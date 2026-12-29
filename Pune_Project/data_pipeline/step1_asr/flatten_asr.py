import json
from pathlib import Path
import pandas as pd

RAW_DIR = Path(r"..\..\L3_Market\asr\raw")
OUT_CSV = Path(r"..\..\L3_Market\asr\asr_pune_flat.csv")
OUT_LOCALITY = Path(r"..\..\L3_Market\asr\asr_pune_locality_benchmark.csv")
SQFT_PER_SQM = 10.7639


def to_num(x):
    if x is None:
        return None
    s = str(x).replace(",", "").strip()
    if s in ("", "-"):
        return None
    if s == "0":
        return 0.0
    try:
        return float(s)
    except Exception:
        return None


def main():
    rows = []
    for path in sorted(RAW_DIR.glob("asr_taluka_*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        for rec in data:
            base = {
                "district": rec.get("district"),
                "taluka": rec.get("taluka"),
                "taluka_value": rec.get("taluka_value"),
                "village": rec.get("village"),
                "village_value": rec.get("village_value"),
                "urban_area": rec.get("urban_area"),
                "urban_value": rec.get("urban_value"),
                "source_url": rec.get("url"),
                "retrieved": rec.get("retrieved"),
            }

            for r in rec.get("urban_rows", []):
                res = to_num(r.get("residential_flat_rate"))
                unit = r.get("unit", "")
                per_sqft = None
                if res is not None and ("चौ" in unit or "sq" in unit.lower() or "मीटर" in unit):
                    per_sqft = round(res / SQFT_PER_SQM, 2)

                rows.append({
                    **base,
                    "record_type": "urban",
                    "survey_description": r.get("survey_description"),
                    "open_land_rate": to_num(r.get("open_land_rate")),
                    "residential_flat_rate": res,
                    "office_rate": to_num(r.get("office_rate")),
                    "shop_rate": to_num(r.get("shop_rate")),
                    "industrial_rate": to_num(r.get("industrial_rate")),
                    "unit": unit,
                    "residential_flat_rate_per_sqft": per_sqft,
                    "assessment_type": None,
                    "assessment_range": None,
                    "rural_rate_inr": None,
                })

            for r in rec.get("rural_rows", []):
                rows.append({
                    **base,
                    "record_type": "rural",
                    "survey_description": None,
                    "open_land_rate": None,
                    "residential_flat_rate": None,
                    "office_rate": None,
                    "shop_rate": None,
                    "industrial_rate": None,
                    "unit": r.get("unit"),
                    "residential_flat_rate_per_sqft": None,
                    "assessment_type": r.get("assessment_type"),
                    "assessment_range": r.get("assessment_range"),
                    "rural_rate_inr": to_num(r.get("rate_inr")),
                })

    df = pd.DataFrame(rows)
    if not df.empty:
        df = df.drop_duplicates(
            subset=[
                "taluka_value", "village_value", "urban_value",
                "record_type", "survey_description",
                "assessment_type", "assessment_range"
            ],
            keep="last"
        )

    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT_CSV, index=False, encoding="utf-8-sig")
    print(f"Wrote {len(df)} rows to {OUT_CSV}")

    # Locality-level benchmark: median residential flat rate per sqft
    urban = df[df["record_type"] == "urban"].copy()
    if not urban.empty:
        urban["locality_key"] = (
            urban["village"].astype(str) + " | " + urban["urban_area"].fillna("").astype(str)
        )
        agg = urban.groupby(
            ["taluka", "village", "urban_area", "locality_key"]
        ).agg(
            n_survey_rows=("residential_flat_rate_per_sqft", "count"),
            median_residential_sqft=("residential_flat_rate_per_sqft", "median"),
            mean_residential_sqft=("residential_flat_rate_per_sqft", "mean"),
            min_residential_sqft=("residential_flat_rate_per_sqft", "min"),
            max_residential_sqft=("residential_flat_rate_per_sqft", "max"),
            median_residential_sqm=("residential_flat_rate", "median"),
        ).reset_index()
        agg.to_csv(OUT_LOCALITY, index=False, encoding="utf-8-sig")
        print(f"Wrote {len(agg)} locality benchmarks to {OUT_LOCALITY}")

    print(df.columns.tolist())


if __name__ == "__main__":
    main()