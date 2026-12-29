from pathlib import Path
import pandas as pd

ASR_DIR = Path(r"..\..\L3_Market\asr")
FLAT = ASR_DIR / "asr_pune_flat_clean.csv"
OUT = ASR_DIR / "asr_pune_locality_benchmark_clean.csv"

def main():
    df = pd.read_csv(FLAT, low_memory=False)

    u = df[df["record_type"] == "urban"].copy()
    u = u[u["residential_flat_rate_per_sqft"].notna()]
    u = u[u["residential_flat_rate_per_sqft"] > 0]

    u["urban_area"] = u["urban_area"].fillna("")
    u["locality_key"] = u["village"].astype(str) + " | " + u["urban_area"].astype(str)

    agg = u.groupby(
        ["taluka", "village", "urban_area", "locality_key"],
        dropna=False
    ).agg(
        n_survey_rows=("residential_flat_rate_per_sqft", "count"),
        median_residential_sqft=("residential_flat_rate_per_sqft", "median"),
        mean_residential_sqft=("residential_flat_rate_per_sqft", "mean"),
        min_residential_sqft=("residential_flat_rate_per_sqft", "min"),
        max_residential_sqft=("residential_flat_rate_per_sqft", "max"),
        median_residential_sqm=("residential_flat_rate", "median"),
    ).reset_index()

    agg = agg[agg["median_residential_sqft"] > 0]
    agg.to_csv(OUT, index=False, encoding="utf-8-sig")
    print(f"Urban benchmark rows: {len(agg)} -> {OUT}")
    print(agg.sort_values(["taluka", "village"])[["taluka","village","urban_area","n_survey_rows","median_residential_sqft"]].to_string(index=False))

if __name__ == "__main__":
    main()