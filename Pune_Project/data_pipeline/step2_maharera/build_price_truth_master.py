import re
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
LISTINGS = ROOT / "L3_Market" / "listings" / "pune_listings_price_master.csv"
ASR = ROOT / "L3_Market" / "asr" / "asr_pune_locality_benchmark.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master.csv"


def norm(s):
    if pd.isna(s):
        return ""
    s = str(s).lower()
    s = re.sub(r"[^a-z0-9\u0900-\u097F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def main():
    df = pd.read_csv(LISTINGS)
    asr = pd.read_csv(ASR)

    asr["village_norm"] = asr["village"].apply(norm)
    asr["urban_norm"] = asr["urban_area"].fillna("").apply(norm)
    asr["taluka_norm"] = asr["taluka"].apply(norm)

    asr_lookup = asr.groupby("village_norm").agg(
        asr_median_sqft=("median_residential_sqft", "median"),
        asr_min_sqft=("min_residential_sqft", "min"),
        asr_max_sqft=("max_residential_sqft", "max"),
        asr_taluka=("taluka", "first"),
    ).reset_index()

    df["locality_norm"] = df["locality_norm"].fillna("")
    df = df.merge(asr_lookup, left_on="locality_norm", right_on="village_norm", how="left")

    unmatched = df["asr_median_sqft"].isna()
    if unmatched.any():
        asr_tokens = [
            (r["village_norm"], r["asr_median_sqft"], r["asr_taluka"])
            for _, r in asr_lookup.iterrows() if r["village_norm"]
        ]
        for idx in df[unmatched].index:
            loc = df.at[idx, "locality_norm"]
            if not loc:
                continue
            for v, med, tal in asr_tokens:
                if len(v) >= 4 and (v in loc or loc in v):
                    df.at[idx, "asr_median_sqft"] = med
                    df.at[idx, "asr_taluka"] = tal
                    break

    mask = (
        df["price_per_sqft"].notna()
        & df["asr_median_sqft"].notna()
        & (df["asr_median_sqft"] > 0)
    )
    df["price_to_asr_ratio"] = None
    df.loc[mask, "price_to_asr_ratio"] = (
        df.loc[mask, "price_per_sqft"] / df.loc[mask, "asr_median_sqft"]
    ).round(3)

    def band(r):
        if pd.isna(r):
            return "unknown"
        if r > 1.3:
            return "overpriced_vs_asr"
        if r < 0.9:
            return "below_asr_flag"
        return "fair_vs_asr"

    df["price_band"] = df["price_to_asr_ratio"].apply(band)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")
    print(f"Wrote {len(df)} rows -> {OUT}")
    print("ASR matched:", df["asr_median_sqft"].notna().sum(), "/", len(df))
    print("price_to_asr computed:", df["price_to_asr_ratio"].notna().sum())
    print(df["price_band"].value_counts().to_string())
    print(
        df[
            ["locality_raw", "price_per_sqft", "asr_median_sqft",
             "price_to_asr_ratio", "price_band"]
        ].head(10).to_string()
    )


if __name__ == "__main__":
    main()