import argparse
import hashlib
import json
import re
from datetime import date
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "L3_Market" / "maharera"
PROV = ROOT / "data_pipeline" / "provenance.csv"


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda: f.read(65536), b""):
            h.update(b)
    return h.hexdigest()


def parse_raw(s):
    try:
        j = json.loads(s) if isinstance(s, str) else {}
        return j.get("portal_project_id"), j.get("view_url"), j.get("search_pincode")
    except Exception:
        return None, None, None


def parse_carpets(s):
    if pd.isna(s):
        return []
    text = str(s)
    sqfts = []
    for m in re.finditer(r"(\d+(?:\.\d+)?)\s*(?:sq\.?\s*ft|sqft)", text, re.I):
        sqfts.append(float(m.group(1)))
    if not sqfts:
        for m in re.finditer(r"(\d+(?:\.\d+)?)\s*(?:sq\.?\s*m|sqm)", text, re.I):
            sqfts.append(round(float(m.group(1)) * 10.7639, 2))
    return sqfts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default=str(OUT_DIR / "maharera_pune_projects_raw.csv"))
    args = ap.parse_args()

    raw = Path(args.raw)
    if not raw.exists():
        raise SystemExit(f"Missing raw file: {raw}")

    df = pd.read_csv(raw, low_memory=False)
    print("Raw shape:", df.shape)

    if "project_district" in df.columns:
        pune = df[df["project_district"].astype(str).str.strip().str.lower() == "pune"].copy()
    else:
        pune = df.copy()
    print("Pune projects:", len(pune))

    # Normalize strings
    for c in ["rera_number", "project_name", "builder_name", "pincode",
              "project_taluka", "project_village", "project_location"]:
        if c in pune.columns:
            pune[c] = pune[c].astype(str).str.strip().replace({"nan": None, "": None})

    if "pincode" in pune.columns:
        pune["pincode"] = pune["pincode"].astype(str).str.replace(r"\.0$", "", regex=True)

    # Dates
    for c in ["rera_possession_date", "revised_possession_date",
              "claimed_possession_date", "last_updated", "details_fetched_at"]:
        if c in pune.columns:
            pune[c] = pd.to_datetime(pune[c], errors="coerce")

    # Numeric
    for c in ["total_units", "sold_units", "available_units",
              "latitude", "longitude", "complaint_count", "litigation_count",
              "price_per_sqft", "min_price", "max_price"]:
        if c in pune.columns:
            pune[c] = pd.to_numeric(pune[c], errors="coerce")

    # raw_data extraction
    if "raw_data" in pune.columns:
        parsed = pune["raw_data"].apply(parse_raw)
        pune["portal_project_id"] = [x[0] for x in parsed]
        pune["view_url"] = [x[1] for x in parsed]
        pune["search_pincode"] = [x[2] for x in parsed]

    # Carpets
    if "available_carpets" in pune.columns:
        carpets = pune["available_carpets"].apply(parse_carpets)
        pune["carpet_count"] = [len(x) for x in carpets]
        pune["carpet_min_sqft"] = [min(x) if x else None for x in carpets]
        pune["carpet_max_sqft"] = [max(x) if x else None for x in carpets]
        pune["carpet_median_sqft"] = [pd.Series(x).median() if x else None for x in carpets]

    # Delay + absorption
    pune["delay_days"] = (pune["revised_possession_date"] - pune["rera_possession_date"]).dt.days
    pune["is_delayed_gt_90"] = pune["delay_days"].fillna(0) > 90
    pune["is_delayed_gt_365"] = pune["delay_days"].fillna(0) > 365

    today = pd.Timestamp(date.today())
    pune["is_overdue"] = (
        pune["revised_possession_date"].notna()
        & (pune["revised_possession_date"] < today)
    )

    pune["sold_ratio"] = None
    if "sold_units" in pune.columns and "total_units" in pune.columns:
        r = pune["sold_units"] / pune["total_units"].replace(0, None)
        pune["sold_ratio"] = r.clip(lower=0, upper=1)

    pune["is_sold_out"] = pune["sold_ratio"].fillna(0) >= 0.95

    def derive_status(r):
        if r.get("is_sold_out"):
            return "sold_out"
        if r.get("is_overdue"):
            return "overdue"
        if r.get("is_delayed_gt_365"):
            return "long_delayed"
        if r.get("is_delayed_gt_90"):
            return "delayed"
        return "active"

    pune["status_derived"] = pune.apply(derive_status, axis=1)

    # Complaints: free API usually empty -> default 0
    if "complaint_count" not in pune.columns:
        pune["complaint_count"] = 0
    else:
        pune["complaint_count"] = pune["complaint_count"].fillna(0)
    pune["complaint_source"] = "maharera_free_api"

    if "litigation_count" not in pune.columns:
        pune["litigation_count"] = None

    # Locality key fallback
    pune["locality_key"] = (
        pune["pincode"].fillna("").astype(str) + " | " +
        pune["project_taluka"].fillna("").astype(str)
    )

    out_projects = OUT_DIR / "maharera_pune_projects.csv"
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    pune.to_csv(out_projects, index=False, encoding="utf-8-sig")
    print(f"Wrote {len(pune)} projects -> {out_projects}")

    # Builder features
    b = pune[pune["builder_name"].notna()].copy()
    builders = b.groupby("builder_name").agg(
        builder_project_count=("rera_number", "count"),
        builder_total_units=("total_units", "sum"),
        builder_sold_units=("sold_units", "sum"),
        builder_avg_sold_ratio=("sold_ratio", "mean"),
        builder_sold_out_share=("is_sold_out", "mean"),
        builder_delayed_share=("is_delayed_gt_90", "mean"),
        builder_long_delayed_share=("is_delayed_gt_365", "mean"),
        builder_overdue_share=("is_overdue", "mean"),
        builder_avg_delay_days=("delay_days", "mean"),
        builder_median_delay_days=("delay_days", "median"),
        builder_max_delay_days=("delay_days", "max"),
        builder_total_complaints=("complaint_count", "sum"),
        builder_median_carpet_sqft=("carpet_median_sqft", "median"),
        builder_distinct_pincodes=("pincode", "nunique"),
    ).reset_index()

    builders["builder_complaints_per_100_units"] = (
        builders["builder_total_complaints"]
        / builders["builder_total_units"].replace(0, None) * 100
    ).fillna(0)

    builders["builder_risk_score"] = (
        0.35 * builders["builder_delayed_share"].fillna(0)
        + 0.25 * builders["builder_overdue_share"].fillna(0)
        + 0.20 * builders["builder_long_delayed_share"].fillna(0)
        + 0.15 * (builders["builder_complaints_per_100_units"].fillna(0).clip(0, 1))
        + 0.05 * (1 - builders["builder_avg_sold_ratio"].fillna(0))
    ).round(3)

    out_builders = OUT_DIR / "maharera_pune_builder_features.csv"
    builders.to_csv(out_builders, index=False, encoding="utf-8-sig")
    print(f"Wrote {len(builders)} builders -> {out_builders}")

    # Pincode summary
    pin = pune.groupby("pincode").agg(
        n_projects=("rera_number", "count"),
        n_units=("total_units", "sum"),
        n_sold_units=("sold_units", "sum"),
        avg_sold_ratio=("sold_ratio", "mean"),
        delayed_share=("is_delayed_gt_90", "mean"),
        overdue_share=("is_overdue", "mean"),
        avg_delay_days=("delay_days", "mean"),
        total_complaints=("complaint_count", "sum"),
        median_carpet_sqft=("carpet_median_sqft", "median"),
        sold_out_share=("is_sold_out", "mean"),
    ).reset_index()
    pin["complaints_per_100_units"] = (
        pin["total_complaints"] / pin["n_units"].replace(0, None) * 100
    ).fillna(0)

    out_pin = OUT_DIR / "maharera_pune_pincode_summary.csv"
    pin.to_csv(out_pin, index=False, encoding="utf-8-sig")
    print(f"Wrote {len(pin)} pincode summaries -> {out_pin}")

    # Provenance
    row = {
        "dataset": "MahaRERA Pune Projects + Builder Risk (free API)",
        "source_org": "MahaRERA via pratik268/mahaRERA-explorer",
        "url": "https://maharerait.maharashtra.gov.in/public/project/search",
        "date_retrieved": date.today().isoformat(),
        "licence": "Government public registry",
        "rows": len(pune),
        "columns": ",".join(pune.columns.tolist()),
        "spatial_resolution": "pincode / taluka / coarse centroid",
        "temporal_resolution": "project-level (possession dates, fetch date)",
        "sha256": sha256(out_projects),
        "notes": f"raw_rows={len(df)}; builders={len(builders)}; pincodes={len(pin)}; prices absent in free API",
        "file_path": str(out_projects),
    }
    PROV.parent.mkdir(parents=True, exist_ok=True)
    if PROV.exists():
        p = pd.read_csv(PROV, encoding="utf-8-sig")
        p = p[p["dataset"] != row["dataset"]] if "dataset" in p.columns else p
        p = pd.concat([p, pd.DataFrame([row])], ignore_index=True)
    else:
        p = pd.DataFrame([row])
    p.to_csv(PROV, index=False, encoding="utf-8-sig")
    print("Provenance logged.")

    print("\nStatus derived:\n", pune["status_derived"].value_counts().to_string())
    print("\nTop risk builders:\n",
          builders.sort_values("builder_risk_score", ascending=False)[
              ["builder_name", "builder_project_count", "builder_avg_delay_days",
               "builder_delayed_share", "builder_risk_score"]
          ].head(10).to_string(index=False))


if __name__ == "__main__":
    main()