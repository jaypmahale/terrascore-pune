from pathlib import Path
import pandas as pd

ASR_DIR = Path(r"..\..\L3_Market\asr")
FLAT = ASR_DIR / "asr_pune_flat.csv"
URBAN_OUT = ASR_DIR / "asr_pune_locality_benchmark.csv"
AGRI_OUT = ASR_DIR / "asr_pune_agri_benchmark.csv"

ACRES_PER_HECTARE = 2.47105
SQM_PER_HECTARE = 10000.0


def main():
    df = pd.read_csv(FLAT)
    print("Loaded flat:", len(df))

    # Ensure agri columns exist
    if "agri_rate_per_hectare" not in df.columns:
        df["agri_rate_per_hectare"] = df["rural_rate_inr"]
    df["agri_rate_per_acre"] = df["agri_rate_per_hectare"] / ACRES_PER_HECTARE
    df["agri_rate_per_sqm"] = df["agri_rate_per_hectare"] / SQM_PER_HECTARE

    # --- URBAN: include villages with urban_area = None ---
    u = df[df["record_type"] == "urban"].copy()
    u["urban_area"] = u["urban_area"].fillna("")
    u["locality_key"] = u["village"].astype(str) + " | " + u["urban_area"].astype(str)
    u = u[u["residential_flat_rate_per_sqft"].notna()]

    agg_u = u.groupby(
        ["taluka", "village", "urban_area", "locality_key"], dropna=False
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

    # --- RURAL: filter garbage wrapper rows ---
    r = df[df["record_type"] == "rural"].copy()
    before = len(r)

    r = r[r["assessment_range"].notna()]
    r = r[r["assessment_type"].notna()]
    r["assessment_type"] = r["assessment_type"].astype(str).str.strip()
    r["assessment_range"] = r["assessment_range"].astype(str).str.strip()

    # Drop page-wrapper / header garbage
    bad_type = r["assessment_type"].str.contains(
        "Assesment Type|Select Year|Vibhag Number|Year 20|Loading", case=False, na=False
    )
    bad_range = r["assessment_range"].str.contains(
        "Assesment Range|Select", case=False, na=False
    )
    r = r[~bad_type & ~bad_range]
    r = r[r["assessment_type"].str.len() < 80]
    r = r[r["assessment_range"].str.len() < 40]
    r = r[r["agri_rate_per_hectare"].notna()]

    print(f"Rural rows: before={before}, after_clean={len(r)}")

    agg_r = r.groupby(
        ["taluka", "village", "assessment_type", "assessment_range"], dropna=False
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

    # Save updated flat with agri columns
    df.to_csv(FLAT, index=False, encoding="utf-8-sig")

    print("\nUrban sample (non-Pune-City villages):")
    print(
        agg_u[agg_u["urban_area"].eq("")][
            ["taluka", "village", "median_residential_sqft"]
        ].head(20).to_string(index=False)
    )
    print("\nAgri sample (clean):")
    print(
        agg_r[
            ["taluka", "village", "assessment_type", "assessment_range",
             "median_rate_per_hectare", "median_rate_per_acre"]
        ].head(10).to_string(index=False)
    )


if __name__ == "__main__":
    main()