from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
XLSX = ROOT / "L3_Market" / "pune_real_estate_clean.xlsx"
FINAL_MASTER = ROOT / "L3_Market" / "pune_properties_final_master.csv"
V4 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v4.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_master_enriched_v1.csv"


def norm_str(x):
    if pd.isna(x):
        return ""
    return str(x).strip().lower()


def num(x):
    try:
        return round(float(x), 2)
    except Exception:
        return None


def base_signature(df):
    sig = []
    for _, r in df.iterrows():
        sig.append((
            norm_str(r.get("name_property")),
            norm_str(r.get("location")),
            num(r.get("area_sqft")),
            norm_str(r.get("bhk")),
            num(r.get("bathroom")),
            num(r.get("price_lakhs")),
            num(r.get("rating")),
        ))
    return sig


def v4_signature(df):
    sig = []
    for _, r in df.iterrows():
        price_lakhs = None
        if pd.notna(r.get("price_inr")):
            price_lakhs = round(float(r.get("price_inr")) / 100000.0, 2)
        sig.append((
            norm_str(r.get("project_name")),
            norm_str(r.get("locality_raw")),
            num(r.get("area_sqft")),
            norm_str(r.get("bhk")),
            num(r.get("bathrooms")),
            price_lakhs,
            num(r.get("rating")),
        ))
    return sig


def main():
    base = pd.read_excel(XLSX)
    fm = pd.read_csv(FINAL_MASTER, low_memory=False)
    v4 = pd.read_csv(V4, low_memory=False)

    print("base rows:", len(base), "| final_master rows:", len(fm), "| v4 rows:", len(v4))

    if not (len(base) == len(fm) == len(v4)):
        raise SystemExit("Row count mismatch — cannot row-align safely. Paste row counts.")

    base_sig = base_signature(base)
    fm_sig = base_signature(fm)
    v4_sig = v4_signature(v4)

    if base_sig != fm_sig:
        print("First mismatches base vs final_master:")
        shown = 0
        for i, (a, b) in enumerate(zip(base_sig, fm_sig)):
            if a != b:
                print(i, "base=", a, "fm=", b)
                shown += 1
                if shown >= 10:
                    break
        raise SystemExit("final_master row order/signature mismatch")

    if base_sig != v4_sig:
        print("First mismatches base vs v4:")
        shown = 0
        for i, (a, b) in enumerate(zip(base_sig, v4_sig)):
            if a != b:
                print(i, "base=", a, "v4=", b)
                shown += 1
                if shown >= 10:
                    break
        raise SystemExit("v4 row order/signature mismatch")

    print("Row alignment OK: base, final_master, v4 are row-identical.")

    # Add source row
    v4 = v4.reset_index(drop=True)
    fm = fm.reset_index(drop=True)
    v4["source_row"] = range(len(v4))
    fm["source_row"] = range(len(fm))

    enrich_cols = [
        "latitude", "longitude", "clean_location", "extracted_builder",
        "name", "prabhag", "name_mr", "ward_distance_km",
        "station_name_left", "avg_aqi", "avg_pm25", "avg_pm10",
        "dist_to_station_km", "station_name_right",
        "avg_water_level_m", "avg_level_change_m", "dist_to_well_km",
        "max_daily_rain_mm", "dist_to_grid_km",
        "dist_metro_km", "nearest_metro",
        "dist_hospital_km", "dist_school_km",
        "builder_keyword", "risk_score", "total_complaints",
    ]
    enrich_cols = [c for c in enrich_cols if c in fm.columns]

    fm_small = fm[["source_row"] + enrich_cols].copy()

    merged = v4.merge(fm_small, on="source_row", how="left", suffixes=("", "_fm"))

    # Rename old/legacy features so they are not confused with new Step 3/4/5 features
    rename_map = {
        "avg_aqi": "legacy_avg_aqi",
        "avg_pm25": "legacy_avg_pm25",
        "avg_pm10": "legacy_avg_pm10",
        "dist_to_station_km": "legacy_dist_to_station_km",
        "avg_water_level_m": "legacy_avg_water_level_m",
        "avg_level_change_m": "legacy_avg_level_change_m",
        "dist_to_well_km": "legacy_dist_to_well_km",
        "max_daily_rain_mm": "legacy_max_daily_rain_mm",
        "dist_to_grid_km": "legacy_dist_to_grid_km",
        "dist_metro_km": "legacy_dist_metro_km",
        "nearest_metro": "legacy_nearest_metro",
        "dist_hospital_km": "legacy_dist_hospital_km",
        "dist_school_km": "legacy_dist_school_km",
        "builder_keyword": "legacy_builder_keyword",
        "risk_score": "legacy_builder_risk_score",
        "total_complaints": "legacy_total_complaints",
    }
    merged = merged.rename(columns=rename_map)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    merged.to_csv(OUT, index=False, encoding="utf-8-sig")

    print(f"Wrote {len(merged)} rows -> {OUT}")
    print("\nKey non-null counts:")
    for c in [
        "latitude", "longitude", "name", "prabhag",
        "legacy_avg_aqi", "legacy_avg_water_level_m",
        "legacy_avg_level_change_m", "legacy_dist_to_well_km",
        "legacy_dist_metro_km", "legacy_dist_hospital_km", "legacy_dist_school_km",
    ]:
        if c in merged.columns:
            print(f"  {c}: {merged[c].notna().sum()}")

    print("\nSample:")
    cols = [c for c in [
        "project_name", "locality_raw", "latitude", "longitude",
        "name", "prabhag", "legacy_avg_water_level_m",
        "legacy_avg_level_change_m", "legacy_dist_to_well_km"
    ] if c in merged.columns]
    print(merged[cols].head(10).to_string(index=False))


if __name__ == "__main__":
    main()