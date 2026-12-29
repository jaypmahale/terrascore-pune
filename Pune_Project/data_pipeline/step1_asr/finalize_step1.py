from pathlib import Path
import pandas as pd

ASR_DIR = Path(r"..\..\L3_Market\asr")
FLAT = ASR_DIR / "asr_pune_flat.csv"
URBAN_OUT = ASR_DIR / "asr_pune_locality_benchmark.csv"
AGRI_OUT = ASR_DIR / "asr_pune_agri_benchmark.csv"

SQFT_PER_SQM = 10.7639
SQM_PER_HECTARE = 10000.0
ACRES_PER_HECTARE = 2.47105


def main():
    df = pd.read_csv(FLAT)
    print("Loaded flat rows:", len(df), "columns:", df.columns.tolist())

    # Add agri conversion columns if missing
    if "agri_rate_per_hectare" not in df.columns:
        df["agri_rate_per_hectare"] = df["rural_rate_inr"]
        df["agri_rate_per_acre"] = df["agri_rate_per_hectare"] / ACRES_PER_HECTARE
        df["agri_rate_per_sqm"] = df["agri_rate_per_hectare"] / SQM_PER_HECTARE

    df.to_csv(FLAT, index=False, encoding="utf-8-sig")
    print("Updated flat CSV:", FLAT)

    # Urban locality benchmark (all urban villages, not just Pune City peths)
    u = df[df["record_type"] == "urban"].copy()
    if not u.empty:
        u["locality_key"] = (
            u["village"].astype(str) + " | " + u["urban_area"].fillna("").astype(str)
        )
        agg_u = u.groupby(
            ["taluka", "village", "urban_area", "locality_key"]
        ).agg(
            n_survey_rows=("residential_flat_rate_per_sqft", "count"),
            median_residential_sqft=("residential_flat_rate_per_sqft", "median"),
            mean_residential_sqft=("residential_flat_rate_per_sqft", "mean"),
            min_residential_sqft=("residential_flat_rate_per_sqft", "min"),
            max_residential_sqft=("residential_flat_rate_per_sqft", "max"),
            median_residential_sqm=("residential_flat_rate", "median"),
        ).reset_index()
        agg_u.to_csv(URBAN_OUT, index=False, encoding="utf-8-sig")
        print(f"Urban benchmarks: {len(agg_u)} -> {URBAN_OUT}")

    # Agri benchmark
    r = df[df["record_type"] == "rural"].copy()
    if not r.empty:
        agg_r = r.groupby(
            ["taluka", "village", "assessment_type", "assessment_range"]
        ).agg(
            n_rows=("agri_rate_per_hectare", "count"),
            median_rate_per_hectare=("agri_rate_per_hectare", "median"),
            median_rate_per_acre=("agri_rate_per_acre", "median"),
            median_rate_per_sqm=("agri_rate_per_sqm", "median"),
            min_rate_per_hectare=("agri_rate_per_hectare", "min"),
            max_rate_per_hectare=("agri_rate_per_hectare", "max"),
        ).reset_index()
        agg_r.to_csv(AGRI_OUT, index=False, encoding="utf-8-sig")
        print(f"Agri benchmarks: {len(agg_r)} -> {AGRI_OUT}")

    print("\nSample urban benchmarks:")
    print(agg_u[["taluka", "village", "urban_area", "median_residential_sqft"]].head(15).to_string(index=False))
    print("\nSample agri benchmarks:")
    print(agg_r[["taluka", "village", "assessment_type", "assessment_range", "median_rate_per_hectare", "median_rate_per_acre"]].head(10).to_string(index=False))


if __name__ == "__main__":
    main()