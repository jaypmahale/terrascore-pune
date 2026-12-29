from pathlib import Path
from typing import Optional
import copy
import json
import os
import sys

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import numpy as np
import pandas as pd
import requests
import xgboost as xgb

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from rag_engine import PuneHybridRagEngine
from telemetry_service import (
    PILOT_LOCALITY_FILTERS,
    build_or_load_telemetry,
    enrich_wards_geojson,
    filter_df_by_locality as ts_filter_df,
)

PREDICTIONS_CSV = BASE_DIR / "L3_Market" / "PUNE_FINAL_PREDICTIONS.csv"
MODEL_PATH = BASE_DIR / "L3_Market" / "xgb_model.joblib"
WARDS_GEOJSON_PATH = BASE_DIR / "L1_Geospatial" / "pune.2017.wards.geojson"

app = FastAPI(title="Pune PropTech AI / TERRASCORE API", version="1.2.0")

# Allow localhost + any comma-separated public frontend URLs from ALLOWED_ORIGINS env var
extra_origins = [
    o.strip().rstrip("/")
    for o in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        *extra_origins,
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$|^https://.*\.vercel\.app$|^https://.*\.github\.io$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# Load Data, XGBoost Model, Telemetry Cache & Hybrid RAG Engine
df = pd.read_csv(PREDICTIONS_CSV)
model = joblib.load(MODEL_PATH)
telemetry_cache = build_or_load_telemetry(df, model)
enriched_wards_gj = enrich_wards_geojson(WARDS_GEOJSON_PATH, df) if WARDS_GEOJSON_PATH.exists() else None
rag_engine = PuneHybridRagEngine(df, telemetry_cache.get("localities", {}))


def filter_df_by_locality(locality_id: str) -> pd.DataFrame:
    return ts_filter_df(df, locality_id)


def clean_records(frame: pd.DataFrame) -> list[dict]:
    rec = frame.copy().astype(object).where(pd.notna(frame), None)
    return rec.to_dict(orient="records")


# ==============================================================================
# PRESERVED ORIGINAL PUNE_PROJECT ENDPOINTS
# ==============================================================================


@app.get("/wards")
def get_wards():
    """Returns a list of all available wards for the dropdown."""
    wards = sorted(df["name"].dropna().unique().tolist())
    return {"wards": wards}


@app.get("/properties/{ward_name}")
def get_properties(ward_name: str):
    ward_props = df[df["name"] == ward_name]
    if ward_props.empty:
        raise HTTPException(status_code=404, detail="Ward not found")

    columns = [
        "name_property",
        "price_lakhs",
        "predicted_fair_price",
        "percent_diff",
        "latitude",
        "longitude",
        "water_scarcity_index",
        "is_water_crisis_zone",
        "avg_aqi",
    ]
    missing = [col for col in columns if col not in ward_props.columns]
    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"Required map columns missing from prediction CSV: {missing}",
        )

    records = ward_props[columns].copy()
    records = records.astype(object).where(pd.notna(records), None)
    records["is_water_crisis_zone"] = records["is_water_crisis_zone"].map(
        lambda value: bool(value) if value is not None else None
    )
    return records.to_dict(orient="records")


@app.get("/property/{property_name}")
def get_property_details(property_name: str):
    """Returns full data (Valuation, Water Risk, Infra) for the dashboard cards."""
    prop = df[df["name_property"] == property_name]
    if prop.empty:
        raise HTTPException(status_code=404, detail="Property not found")

    p = prop.iloc[0]

    return {
        "name": p["name_property"],
        "location": p["location"],
        "ward": p["name"],
        "coordinates": {"lat": float(p["latitude"]), "lng": float(p["longitude"])},
        "valuation": {
            "asking_price": float(p["price_lakhs"]),
            "ai_fair_price": round(float(p["predicted_fair_price"]), 2),
            "igr_registered_price": float(p["synthetic_igr_registered_price_lakhs"]),
            "percent_diff": round(float(p["percent_diff"]), 2),
        },
        "water_risk": {
            "scarcity_index": round(float(p["water_scarcity_index"]), 1),
            "is_crisis_zone": bool(p["is_water_crisis_zone"]),
            "groundwater_depth_m": float(p["avg_water_level_m"]),
            "depletion_rate_m": float(p["avg_level_change_m"]),
        },
        "infrastructure": {
            "metro_km": round(float(p["dist_metro_km"]), 1),
            "upcoming_metro_km": round(float(p["dist_upcoming_metro_km"]), 1),
            "it_park_km": round(float(p["dist_nearest_it_park_km"]), 1),
            "hospital_km": round(float(p["dist_top_hospital_km"]), 1),
            "school_km": round(float(p["dist_top_school_km"]), 1),
        },
        "environment": {
            "aqi": float(p["avg_aqi"]),
            "max_rainfall_mm": float(p["all_time_max_rain_mm"]),
        },
    }


class AuditRequest(BaseModel):
    property_name: str
    intent: str  # "Homebuyer" or "Investor"


@app.post("/generate-audit")
def generate_audit(req: AuditRequest):
    """Calls the local Ollama LLM to generate a neutral risk audit."""
    prop = df[df["name_property"] == req.property_name]
    if prop.empty:
        raise HTTPException(status_code=404, detail="Property not found")

    p = prop.iloc[0]

    intent_prompt = (
        "Focus heavily on long-term livability, water security, and daily commute."
        if "live" in req.intent.lower() or "home" in req.intent.lower()
        else "Focus heavily on resale value, future appreciation, and environmental risks that could erode ROI."
    )

    prompt = f"""
    You are an objective, neutral AI Real Estate Risk Auditor in Pune.
    DO NOT use sales language. DO NOT provoke the user to buy.

    Property: {p['name_property']} in {p['location']}
    User Intent: {req.intent}
    Valuation: Asking ₹{p['price_lakhs']}L | AI Fair ₹{p['predicted_fair_price']:.2f}L | IGR Registered ₹{p['synthetic_igr_registered_price_lakhs']}L
    Water Scarcity Index: {p['water_scarcity_index']:.1f}/100
    Water Crisis Zone: {"YES" if p['is_water_crisis_zone'] == 1 else "NO"}

    Instructions: Write a 3-paragraph audit. {intent_prompt}
    1. Valuation: Is it overpriced? Compare Asking vs IGR vs AI.
    2. Risk: Detail the water scarcity and AQI impact.
    3. Advisory: Strict recommendation (Proceed, Negotiate, Avoid).
    """

    url = "http://localhost:11434/api/generate"
    payload = {"model": "llama3.2:1b", "prompt": prompt, "stream": False}

    try:
        response = requests.post(url, json=payload, timeout=120)
        response.raise_for_status()
        return {"audit": response.json()["response"]}
    except requests.exceptions.ConnectionError:
        raise HTTPException(status_code=500, detail="Ollama server is not running.")


# ==============================================================================
# TERRASCORE FRONTEND INTEGRATION ENDPOINTS (/health & /v1/*)
# ==============================================================================


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "Pune_Project FastAPI + XGBoost Engine",
        "properties_count": int(len(df)),
        "wards_count": int(df["name"].dropna().nunique()),
        "model_loaded": model is not None,
        "wards_geojson_available": WARDS_GEOJSON_PATH.exists(),
    }


@app.get("/v1/wards-geojson")
def get_wards_geojson():
    if enriched_wards_gj is None:
        raise HTTPException(status_code=404, detail="pune.2017.wards.geojson not found")
    return enriched_wards_gj


@app.get("/v1/localities-summary")
def get_localities_summary():
    return {
        "source": "PUNE_FINAL_PREDICTIONS.csv + CGWB + MPCB + IMD NetCDF",
        "totalProperties": int(len(df)),
        "globalR2": telemetry_cache.get("globalR2"),
        "globalP80ErrPct": telemetry_cache.get("globalP80ErrPct"),
        "localities": telemetry_cache.get("localities", {}),
    }


@app.get("/v1/properties")
def search_properties(
    locality: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=60, ge=1, le=500),
):
    sub = filter_df_by_locality(locality) if locality else df
    if q:
        ql = q.strip().lower()
        sub = sub[
            sub["name_property"].astype(str).str.lower().str.contains(ql, na=False)
            | sub["location"].astype(str).str.lower().str.contains(ql, na=False)
        ]

    cols = [
        "name_property",
        "location",
        "name",
        "area_sqft",
        "bhk",
        "bathroom",
        "price_lakhs",
        "predicted_fair_price",
        "percent_diff",
        "synthetic_igr_registered_price_lakhs",
        "latitude",
        "longitude",
        "water_scarcity_index",
        "is_water_crisis_zone",
        "avg_water_level_m",
        "avg_level_change_m",
        "avg_aqi",
        "avg_pm25",
        "max_daily_rain_mm",
        "dist_metro_km",
        "nearest_metro",
        "dist_upcoming_metro_km",
        "nearest_upcoming_metro",
        "dist_nearest_it_park_km",
        "nearest_it_park",
        "dist_top_hospital_km",
        "nearest_top_hospital",
        "dist_top_school_km",
        "nearest_top_school",
        "builder_tier",
        "risk_score",
        "total_complaints",
    ]
    available = [c for c in cols if c in sub.columns]
    sliced = sub[available].dropna(subset=["latitude", "longitude"]).head(limit)
    return {"count": int(len(sub)), "items": clean_records(sliced)}


class ValuationV1Request(BaseModel):
    localityId: str
    propertyType: str = "Apartment"
    areaSqft: float = 1150
    buildingAgeYears: int = 4
    floorNumber: int = 6
    metroDistanceKm: float = 1.1
    askingPriceTotalInr: float = 10000000
    propertyName: Optional[str] = None


@app.post("/v1/valuation")
def v1_valuation(req: ValuationV1Request):
    """Runs live xgb_model.joblib prediction + XGBoost TreeSHAP feature contributions."""
    sub = filter_df_by_locality(req.localityId)
    ref_row = None

    if req.propertyName:
        matched = df[df["name_property"] == req.propertyName]
        if not matched.empty:
            ref_row = matched.iloc[0]

    if ref_row is None:
        # Median baseline row for the selected locality
        ref_row = sub.iloc[0]

    feature_cols = list(model.feature_names_in_)
    row_dict = {col: float(sub[col].median()) if col in sub.columns and pd.api.types.is_numeric_dtype(sub[col]) else 0.0 for col in feature_cols}

    # Apply user / property configuration
    if req.propertyName and ref_row is not None:
        for col in feature_cols:
            val = ref_row[col] if col in ref_row.index else 0.0
            row_dict[col] = float(val) if pd.notna(val) and isinstance(val, (int, float, np.number)) else 0.0
    else:
        row_dict["area_sqft"] = float(req.areaSqft)
        row_dict["bhk"] = float(max(1, round(req.areaSqft / 520)))
        row_dict["bathroom"] = float(max(1, round(req.areaSqft / 550)))
        row_dict["dist_metro_km"] = float(req.metroDistanceKm)

    X_df = pd.DataFrame([row_dict])[feature_cols].fillna(0.0)
    pred_log = float(model.predict(X_df)[0])
    fair_lakhs = float(np.expm1(pred_log))

    # Real TreeSHAP feature contributions directly from xgb_model.joblib without uncalibrated heuristics
    dm = xgb.DMatrix(X_df)
    contribs = model.get_booster().predict(dm, pred_contribs=True)[0]
    bias_log = float(contribs[-1])
    base_lakhs = float(np.expm1(bias_log))
    total_shap_log = float(np.sum(contribs[:-1])) or 1e-9

    area_used = float(row_dict.get("area_sqft", req.areaSqft)) or float(req.areaSqft)
    fair_total_inr = int(round(fair_lakhs * 100000.0))
    fair_per_sqft = int(round(fair_total_inr / max(1.0, area_used)))
    base_per_sqft = int(round((base_lakhs * 100000.0) / max(1.0, area_used)))

    delta_total_sqft = fair_per_sqft - base_per_sqft
    groups = {
        "Property Size & Layout (Area, BHK, Baths)": ["area_sqft", "bhk", "bathroom"],
        "Water Stress & Groundwater Depth": ["water_scarcity_index", "avg_water_level_m", "avg_level_change_m", "is_water_crisis_zone"],
        "Metro, Highway & IT Park Connectivity": ["dist_metro_km", "dist_upcoming_metro_km", "dist_nearest_it_park_km", "dist_highway_km", "dist_transport_hub_km", "dist_ring_road_interchange_km"],
        "Air Quality, Rainfall & River Proximity": ["avg_aqi", "avg_pm25", "max_daily_rain_mm", "dist_river_km"],
        "Builder Tier, Rating & MahaRERA Risk": ["builder_tier", "rating", "risk_score", "total_complaints"],
        "Social Infra & Ward Scale (Hospitals, Schools, Malls)": ["dist_top_hospital_km", "dist_top_school_km", "dist_mall_km", "ward_population"],
    }

    shap_breakdown = []
    for label, cols in groups.items():
        grp_log = sum(float(contribs[feature_cols.index(c)]) for c in cols if c in feature_cols)
        impact_sqft = int(round((grp_log / total_shap_log) * delta_total_sqft)) if abs(total_shap_log) > 1e-6 else 0
        shap_breakdown.append(
            {
                "feature": label,
                "impactInrPerSqft": impact_sqft,
                "humanNote": "Live XGBoost TreeSHAP attribution across grouped model features",
            }
        )

    asking_inr = int(round(req.askingPriceTotalInr))
    if req.propertyName and ref_row is not None:
        asking_inr = int(round(float(ref_row["price_lakhs"]) * 100000.0))

    asking_per_sqft = int(round(asking_inr / max(1.0, area_used)))
    diff_pct = round(((asking_inr - fair_total_inr) / max(1, fair_total_inr)) * 100.0, 1)

    verdict = "FAIRLY PRICED"
    if diff_pct > 4.5:
        verdict = "OVERPRICED"
    elif diff_pct < -4.5:
        verdict = "UNDERPRICED"

    loc_summary = telemetry_cache.get("localities", {}).get(req.localityId, {})
    err_pct = float(loc_summary.get("predictionIntervalPct") or telemetry_cache.get("globalP80ErrPct") or 12.0)
    err_ratio = max(0.03, err_pct / 100.0)
    interval_low = int(round(fair_total_inr * (1.0 - err_ratio)))
    interval_high = int(round(fair_total_inr * (1.0 + err_ratio)))

    # Synthesize integrated Valuation + Environmental Engine Verdict
    cal_water = float(loc_summary.get("avgWaterScarcityIndex") or row_dict.get("water_scarcity_index", 35.0))
    river_km_val = float(row_dict.get("dist_river_km", loc_summary.get("riverProximityKm", 3.0)))
    metro_km_val = float(row_dict.get("dist_metro_km", req.metroDistanceKm))
    rera_risk_val = float(row_dict.get("risk_score", 0.0))
    subject_label = req.propertyName or f"{req.localityId.replace('-', ' ').title()} ({int(round(area_used))} sq.ft)"

    if diff_pct <= -4.5 and cal_water < 50:
        eng_action = "PROCEED"
        eng_headline = f"Strong Value Entry With Safe Water Fundamentals — {subject_label}"
        eng_summary = (
            f"The asking price sits {abs(diff_pct):.1f}% below our XGBoost fair value estimate while {req.localityId.replace('-', ' ').title()} maintains controlled aquifer stress ({cal_water:.0f}/100)."
        )
    elif cal_water >= 55 and diff_pct > 4.5:
        eng_action = "DEFER / RENEGOTIATE"
        eng_headline = f"Double Caution: Overpriced Ask & Elevated Water Stress — {subject_label}"
        eng_summary = (
            f"Asking sits {diff_pct:+.1f}% above fair value in a stressed groundwater belt ({cal_water:.0f}/100). Counter near ₹{round(fair_total_inr / 100000.0, 1)}L and confirm dedicated pipeline supply."
        )
    elif cal_water >= 55:
        eng_action = "PROCEED WITH DUE DILIGENCE"
        eng_headline = f"Fair Entry Price, Water Safeguards Required — {subject_label}"
        eng_summary = (
            f"Pricing aligns ({diff_pct:+.1f}%), but the aquifer stress rating ({cal_water:.0f}/100) makes society tanker budgets and STP greywater reuse mandatory checks."
        )
    elif diff_pct > 4.5:
        eng_action = "NEGOTIATE FAIR VALUE"
        eng_headline = f"Safe Micro-Market, Counter Above-Model Asking Price — {subject_label}"
        eng_summary = (
            f"Environmental indicators are supportive (water stress {cal_water:.0f}/100), yet the seller quotes {diff_pct:+.1f}% over model fair value (₹{fair_per_sqft:,}/sq.ft). Target ₹{round(fair_total_inr / 100000.0, 1)}L in negotiation."
        )
    else:
        eng_action = "PROCEED"
        eng_headline = f"Aligned Fair Value & Balanced Risk Profile — {subject_label}"
        eng_summary = (
            f"Both valuation ({diff_pct:+.1f}% vs XGBoost estimate) and local aquifer resilience ({cal_water:.0f}/100 stress) sit within healthy bounds."
        )

    top_reasons = [
        f"Price Alignment: {verdict.title()} ({diff_pct:+.1f}% vs ₹{fair_per_sqft:,}/sq.ft AI fair value benchmark).",
        f"Water Reality: Calibrated basin stress is {cal_water:.0f}/100 ({loc_summary.get('cgwbCategory', 'CGWB-tracked')}).",
        f"Access & Buffer: Operational Metro lies {metro_km_val:.1f} km away; river corridor is {river_km_val:.1f} km away.",
    ]
    if rera_risk_val > 2:
        top_reasons.append(f"Builder Flag: CSV MahaRERA risk index reads {rera_risk_val:.1f} — inspect project registration history.")

    homebuyer_note = (
        f"Aim to close near ₹{round(fair_total_inr / 100000.0, 1)}L–₹{round(interval_high / 100000.0, 1)}L only after verifying "
        f"{'tanker costs & summer borewell backup' if cal_water >= 55 else 'carpet-area ratio & municipal pipeline hours'}."
    )
    investor_note = (
        f"Entry above fair value compresses capital upside; benchmark yield net of maintenance within the P80 range "
        f"(₹{round(interval_low / 100000.0, 1)}L–₹{round(interval_high / 100000.0, 1)}L)."
    )

    return {
        "dataStatus": "LIVE_API",
        "localityName": req.propertyName or req.localityId.replace("-", " ").title(),
        "askingPriceTotalInr": asking_inr,
        "askingPerSqft": asking_per_sqft,
        "estimatedFairTotalInr": fair_total_inr,
        "estimatedFairPerSqft": fair_per_sqft,
        "intervalLowInr": interval_low,
        "intervalHighInr": interval_high,
        "differencePct": diff_pct,
        "verdict": verdict,
        "confidenceLabel": f"XGBoost (xgb_model.joblib, R²={telemetry_cache.get('globalR2')}) · Empirical P80 Band (+/- {err_pct}%)",
        "caveats": [
            "Live prediction computed purely by Pune_Project/L3_Market/xgb_model.joblib with TreeSHAP feature attribution.",
            "Prediction interval derived from empirical 80th percentile residual error across Pune_Project listings.",
            "Unit type & building age are outside xgb_model.joblib's 27-feature schema and are not extrapolated synthetically.",
        ],
        "shapBreakdown": shap_breakdown,
        "baseValuePerSqft": base_per_sqft,
        "syntheticIgrLakhs": float(ref_row["synthetic_igr_registered_price_lakhs"]) if req.propertyName else None,
        "propertyMeta": {
            "name": str(ref_row["name_property"]) if req.propertyName else None,
            "ward": str(ref_row["name"]),
            "areaSqft": int(round(area_used)),
            "nearestMetro": str(ref_row["nearest_metro"]),
            "distMetroKm": round(float(ref_row["dist_metro_km"]), 2),
            "nearestItPark": str(ref_row["nearest_it_park"]),
            "distItParkKm": round(float(ref_row["dist_nearest_it_park_km"]), 2),
        },
        "engineVerdict": {
            "actionLabel": eng_action,
            "headline": eng_headline,
            "summary": eng_summary,
            "homebuyerNote": homebuyer_note,
            "investorNote": investor_note,
            "topReasons": top_reasons,
        },
    }


@app.get("/v1/rationale/{locality_id}")
def v1_rationale_get(locality_id: str, property_name: Optional[str] = None):
    loc = telemetry_cache.get("localities", {}).get(locality_id)
    if not loc or not loc.get("structuredBrief"):
        raise HTTPException(status_code=404, detail="Locality rationale not found")

    if not property_name:
        return {
            "status": "LIVE_API",
            "source": "PUNE_FINAL_PREDICTIONS.csv + CGWB + MPCB + IMD",
            "brief": loc["structuredBrief"],
        }

    # Property-specific tailored memorandum built dynamically on top of locality calibration
    matched = df[df["name_property"] == property_name]
    if matched.empty:
        return {
            "status": "LIVE_API",
            "source": "PUNE_FINAL_PREDICTIONS.csv + CGWB + MPCB + IMD",
            "brief": loc["structuredBrief"],
        }

    p = matched.iloc[0]
    base_brief = copy.deepcopy(loc["structuredBrief"])
    ask_l = float(p["price_lakhs"])
    fair_l = float(p["predicted_fair_price"])
    gap_pct = float(p["percent_diff"])
    igr_l = float(p["synthetic_igr_registered_price_lakhs"])
    area_sq = int(round(float(p["area_sqft"])))
    bhk_val = int(round(float(p["bhk"])))
    cal_ws = float(loc.get("avgWaterScarcityIndex", p["water_scarcity_index"]))
    raw_ws = float(p["water_scarcity_index"])
    crisis_flag = int(p["is_water_crisis_zone"]) == 1
    river_km = round(float(p["dist_river_km"]), 2)
    metro_km = round(float(p["dist_metro_km"]), 2)
    up_metro_km = round(float(p["dist_upcoming_metro_km"]), 2)
    hosp_km = round(float(p["dist_top_hospital_km"]), 2)
    school_km = round(float(p["dist_top_school_km"]), 2)
    it_km = round(float(p["dist_nearest_it_park_km"]), 2)

    if gap_pct <= -4.5 and not crisis_flag and cal_ws < 55:
        p_action = "PROCEED"
        p_headline = f"Attractive Fair-Value Discount & Safe Hydrology — {property_name}"
    elif (gap_pct > 5.0 and (crisis_flag or cal_ws >= 70)):
        p_action = "DEFER / RENEGOTIATE"
        p_headline = f"Premium Asking Over Fair Value + Water Stress Alert — {property_name}"
    elif crisis_flag or cal_ws >= 70:
        p_action = "PROCEED WITH DUE DILIGENCE"
        p_headline = f"Verify Water Infrastructure Before Booking — {property_name}"
    elif gap_pct > 5.0:
        p_action = "NEGOTIATE FAIR VALUE"
        p_headline = f"Negotiate Asking Quote Toward ₹{fair_l:.1f}L Model Value — {property_name}"
    else:
        p_action = "PROCEED"
        p_headline = f"Fairly Priced Listing Aligned With Locality Fundamentals — {property_name}"

    base_brief["headlineVerdict"] = (
        f"{property_name} ({str(p['location']).strip()}, {bhk_val} BHK · {area_sq} sq.ft): "
        f"{p_action} · Asking ₹{ask_l:.1f}L vs Fair ₹{fair_l:.1f}L ({gap_pct:+.1f}%)."
    )
    base_brief["executiveSummary"] = (
        f"Property-specific assessment for {property_name} in Ward '{p['name']}' ({bhk_val} BHK, {area_sq} sq.ft): "
        f"Listed at ₹{ask_l:.1f}L against an XGBoost fair valuation of ₹{fair_l:.1f}L ({gap_pct:+.1f}% gap) and a Synthetic IGR benchmark of ₹{igr_l:.1f}L. "
        f"Locality-calibrated water stress sits at {cal_ws:.1f}/100 (property row tag: {'Crisis Zone' if crisis_flag else 'Non-Crisis'}, {raw_ws:.1f}/100)."
    )
    base_brief["strengths"] = [
        f"Micro-Location Transit: {metro_km} km to {p['nearest_metro']} Metro and {up_metro_km} km to upcoming {p['nearest_upcoming_metro']}.",
        f"Daily Convenience & Jobs: {hosp_km} km to {p['nearest_top_hospital']}, {school_km} km to {p['nearest_top_school']}, and {it_km} km to {p['nearest_it_park']}.",
        f"Builder Record in CSV: Listed under {p.get('builder_name', 'Tracked Builder')} (tier {p.get('builder_tier', 'N/A')}, recorded complaints: {int(float(p.get('total_complaints', 0)))}).",
    ]
    base_brief["valuationInterpretation"] = (
        f"{property_name} asks ₹{ask_l:.1f}L (₹{int(round((ask_l*100000)/max(1,area_sq))):,}/sq.ft) versus XGBoost fair value ₹{fair_l:.1f}L "
        f"(₹{int(round((fair_l*100000)/max(1,area_sq))):,}/sq.ft), creating a {gap_pct:+.1f}% price divergence alongside a Synthetic IGR reference of ₹{igr_l:.1f}L."
    )
    base_brief["infrastructureSummary"] = (
        f"{p['nearest_metro']} {metro_km} km · {p['nearest_it_park']} {it_km} km · {p['nearest_top_hospital']} {hosp_km} km · {p['nearest_top_school']} {school_km} km"
    )
    base_brief["engineVerdict"] = {
        "actionLabel": p_action,
        "headline": p_headline,
        "summary": (
            f"{property_name} sits {gap_pct:+.1f}% relative to model fair value in a {loc.get('cgwbCategory', 'tracked')} water pocket "
            f"({cal_ws:.1f}/100 basin stress) with {river_km} km river buffer."
        ),
        "homebuyerNote": (
            f"Check carpeted vs super built-up efficiency on this {area_sq} sq.ft layout, confirm daily tanker vs PMC supply, "
            f"and benchmark final offer near ₹{fair_l:.1f}L."
        ),
        "investorNote": (
            f"Anchor bid closer to ₹{fair_l:.1f}L (Synthetic IGR ref: ₹{igr_l:.1f}L) to preserve margin against {loc.get('predictionIntervalPct', 16.1)}% market uncertainty."
        ),
        "topReasons": [
            f"Pricing Gap: Asking ₹{ask_l:.1f}L vs XGBoost Fair ₹{fair_l:.1f}L ({gap_pct:+.1f}%).",
            f"Hydrology Check: Basin stress {cal_ws:.1f}/100; project row flagged {'Water Crisis' if crisis_flag else 'Safe Water'}.",
            f"Flood & Transit: {river_km} km from river channel; {metro_km} km from {p['nearest_metro']}.",
        ],
    }

    return {
        "status": "LIVE_API",
        "source": "PUNE_FINAL_PREDICTIONS.csv + CGWB + MPCB + IMD",
        "brief": base_brief,
    }


class RationaleV1Request(BaseModel):
    localityId: str
    propertyName: Optional[str] = None
    intent: str = "Investor"


@app.post("/v1/rationale-llm")
def v1_rationale_llm(req: RationaleV1Request):
    """Calls local Ollama (llama3.2:1b) when running; otherwise reports unavailable honestly."""
    sub = filter_df_by_locality(req.localityId)
    if req.propertyName:
        matched = df[df["name_property"] == req.propertyName]
        p = matched.iloc[0] if not matched.empty else sub.iloc[0]
        subject = f"{p['name_property']} ({p['location']}, Ward: {p['name']})"
        asking_l = float(p["price_lakhs"])
        fair_l = float(p["predicted_fair_price"])
        igr_l = float(p["synthetic_igr_registered_price_lakhs"])
        water_idx = float(p["water_scarcity_index"])
        crisis = "YES" if int(p["is_water_crisis_zone"]) == 1 else "NO"
        aqi = float(p["avg_aqi"])
    else:
        cal = telemetry_cache.get("localities", {}).get(req.localityId, {})
        subject = f"{req.localityId.replace('-', ' ').title()} Locality Aggregate ({len(sub)} properties)"
        asking_l = float(cal.get("avgAskingLakhs") or sub["price_lakhs"].mean())
        fair_l = float(cal.get("avgPredictedFairLakhs") or sub["predicted_fair_price"].mean())
        igr_l = float(cal.get("avgSyntheticIgrLakhs") or sub["synthetic_igr_registered_price_lakhs"].mean())
        water_idx = float(cal.get("avgWaterScarcityIndex") or sub["water_scarcity_index"].mean())
        crisis = str(cal.get("cgwbCategory") or ("YES" if water_idx >= 65 else "NO"))
        aqi = float(cal.get("avgAqi") or sub["avg_aqi"].mean())

    intent_prompt = (
        "Focus heavily on long-term livability, water security, and daily commute."
        if "live" in req.intent.lower() or "home" in req.intent.lower()
        else "Focus heavily on resale value, future appreciation, and environmental risks that could erode ROI."
    )

    prompt = (
        f"You are an objective, neutral Pune Real Estate Risk Auditor. Be concise (max 180 words).\n"
        f"Subject: {subject} | Intent: {req.intent}\n"
        f"Valuation: Asking ₹{asking_l:.1f}L | Fair ₹{fair_l:.1f}L | SynIGR ₹{igr_l:.1f}L\n"
        f"Water Stress: {water_idx:.1f}/100 ({crisis}) | Avg AQI: {aqi:.1f}\n"
        f"Write 3 brief paragraphs ({intent_prompt}):\n"
        f"1) Valuation gap (Asking vs Fair vs SynIGR).\n"
        f"2) Water & AQI hazard outlook.\n"
        f"3) Verdict: Proceed, Negotiate, or Avoid."
    )

    try:
        response = requests.post(
            "http://127.0.0.1:11434/api/generate",
            json={
                "model": "llama3.2:1b",
                "prompt": prompt,
                "stream": False,
                "options": {"num_predict": 240, "num_ctx": 1024, "temperature": 0.25},
            },
            timeout=90,
        )
        response.raise_for_status()
        return {
            "status": "OLLAMA_LIVE",
            "model": "llama3.2:1b",
            "subject": subject,
            "audit": response.json().get("response", ""),
        }
    except Exception as exc:
        return {
            "status": "OLLAMA_UNAVAILABLE",
            "model": "llama3.2:1b",
            "subject": subject,
            "audit": None,
            "detail": f"Local Ollama server (http://localhost:11434) is not reachable: {type(exc).__name__}. Start `ollama serve` to enable live LLM audits.",
        }


# ==============================================================================
# RAG CHATBOT ENDPOINTS (/v1/rag/status & /v1/rag/chat)
# ==============================================================================


class RagChatMessage(BaseModel):
    role: str
    content: str


class RagChatRequest(BaseModel):
    question: str
    history: Optional[list[RagChatMessage]] = None
    localityId: Optional[str] = None
    fastMode: bool = False


@app.get("/v1/rag/status")
def rag_status():
    return rag_engine.get_status()


@app.post("/v1/rag/chat")
def rag_chat(req: RagChatRequest):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    hist = [{"role": m.role, "content": m.content} for m in (req.history or [])]
    return rag_engine.answer(
        question=req.question.strip(),
        history=hist,
        locality_hint=req.localityId,
        fast_mode=req.fastMode,
    )
