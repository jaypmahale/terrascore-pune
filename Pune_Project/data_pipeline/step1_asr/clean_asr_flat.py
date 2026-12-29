from pathlib import Path
import pandas as pd

ASR_DIR = Path(r"..\..\L3_Market\asr")
FLAT = ASR_DIR / "asr_pune_flat.csv"
OUT = ASR_DIR / "asr_pune_flat_clean.csv"

def main():
    df = pd.read_csv(FLAT, low_memory=False)
    before = len(df)

    # Drop garbage wrapper rows in assessment_type / assessment_range
    bad_type = df["assessment_type"].fillna("").astype(str).str.contains(
        "Assesment Type|Select Year|Vibhag Number|Year 20|Loading|Select Village|Selected District",
        case=False, regex=True, na=False
    )
    bad_range = df["assessment_range"].fillna("").astype(str).str.contains(
        "Assesment Range|Select|Vibhag", case=False, regex=True, na=False
    )
    too_long_type = df["assessment_type"].fillna("").astype(str).str.len() > 80
    too_long_range = df["assessment_range"].fillna("").astype(str).str.len() > 40

    df = df[~bad_type & ~bad_range & ~too_long_type & ~too_long_range].copy()

    # Also drop rural rows where assessment_type is NaN or rate is NaN
    rural_mask = df["record_type"] == "rural"
    df = df[~(rural_mask & (df["assessment_type"].isna() | df["agri_rate_per_hectare"].isna()))].copy()

    df.to_csv(OUT, index=False, encoding="utf-8-sig")
    print(f"Flat rows: before={before}, after_clean={len(df)} -> {OUT}")
    print("Record types:\n", df["record_type"].value_counts().to_string())

if __name__ == "__main__":
    main()