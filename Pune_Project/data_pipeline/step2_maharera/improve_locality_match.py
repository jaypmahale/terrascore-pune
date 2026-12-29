import re
from difflib import SequenceMatcher
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
LISTINGS = ROOT / "L3_Market" / "listings" / "pune_price_truth_master.csv"
ASR = ROOT / "L3_Market" / "asr" / "asr_pune_locality_benchmark.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_v2.csv"
UNMATCHED = ROOT / "L3_Market" / "listings" / "unmatched_localities.csv"

ALIASES = {
    "lohgaon": "lohegaon",
    "kivale": "kiwale",
    "pimpale": "pimple",
    "pimpari": "pimpri",
    "pimpri chinchwad": "pimpri",
    "pcmc": "pimpri",
    "pmc": "pune",
    "mauje": "",
    "village": "",
    "budruk": "bk",
    "buduruk": "bk",
    "khurd": "kd",
    "kd": "khurd",
    "bk": "budruk",
    "marunji marunji": "marunji",
    "wagholi pmc": "wagholi",
    "wagholi khalil": "wagholi",
    "pune city": "pune",
}


def norm(s):
    if pd.isna(s):
        return ""
    s = str(s).lower()
    s = re.sub(r"[^a-z0-9\u0900-\u097F]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    for a, b in ALIASES.items():
        s = s.replace(a, b)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def sim(a, b):
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a, b).ratio()


def main():
    df = pd.read_csv(LISTINGS)
    asr = pd.read_csv(ASR)

    asr["v_norm"] = asr["village"].apply(norm)
    asr["u_norm"] = asr["urban_area"].fillna("").apply(norm)
    asr["key"] = (asr["v_norm"] + " " + asr["u_norm"]).str.strip()

    # Deduplicate ASR keys to median
    asr_lookup = asr.groupby("key").agg(
        asr_median_sqft=("median_residential_sqft", "median"),
        asr_min_sqft=("min_residential_sqft", "min"),
        asr_max_sqft=("max_residential_sqft", "max"),
        asr_taluka=("taluka", "first"),
        asr_village=("village", "first"),
        asr_urban_area=("urban_area", "first"),
    ).reset_index()

    asr_keys = asr_lookup["key"].tolist()

    df["locality_norm2"] = df["locality_norm"].fillna("").apply(norm)

    matches = []
    for loc in df["locality_norm2"]:
        best_key = None
        best_score = 0.0
        best_method = None

        if not loc:
            matches.append((None, 0.0, "empty"))
            continue

        # 1. exact
        if loc in asr_keys:
            best_key = loc
            best_score = 1.0
            best_method = "exact"
        else:
            # 2. substring either way
            for k in asr_keys:
                if len(k) >= 4 and (k in loc or loc in k):
                    sc = sim(loc, k)
                    if sc > best_score:
                        best_score = sc
                        best_key = k
                        best_method = "substring"
            # 3. fuzzy
            for k in asr_keys:
                sc = sim(loc, k)
                if sc > best_score:
                    best_score = sc
                    best_key = k
                    best_method = "fuzzy"

        if best_score >= 0.80:
            matches.append((best_key, round(best_score, 3), best_method))
        else:
            matches.append((None, round(best_score, 3), "unmatched"))

    df["asr_key"] = [m[0] for m in matches]
    df["asr_match_score"] = [m[1] for m in matches]
    df["asr_match_method"] = [m[2] for m in matches]

    df = df.merge(
        asr_lookup[["key", "asr_median_sqft", "asr_min_sqft", "asr_max_sqft",
                    "asr_taluka", "asr_village", "asr_urban_area"]],
        left_on="asr_key", right_on="key", how="left", suffixes=("", "_new")
    )

    # Keep original exact matches if present
    df["asr_median_sqft"] = df["asr_median_sqft"].fillna(df["asr_median_sqft_new"])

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
            return "above_asr"
        if r < 0.9:
            return "below_asr"
        return "near_asr"

    df["price_band"] = df["price_to_asr_ratio"].apply(band)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")

    matched = df["asr_median_sqft"].notna().sum()
    print(f"Wrote {len(df)} rows -> {OUT}")
    print(f"ASR matched: {matched} / {len(df)} ({matched/len(df)*100:.1f}%)")
    print("Match methods:\n", df["asr_match_method"].value_counts().to_string())
    print("\nPrice bands:\n", df["price_band"].value_counts().to_string())

    # Top unmatched localities
    un = df[df["asr_median_sqft"].isna()].copy()
    top_un = un["locality_raw"].fillna("unknown").value_counts().head(40)
    top_un.to_csv(UNMATCHED, encoding="utf-8-sig")
    print("\nTop unmatched localities:\n", top_un.to_string())

    print("\nSample matched:")
    print(
        df[df["asr_median_sqft"].notna()][
            ["locality_raw", "asr_village", "asr_urban_area",
             "price_per_sqft", "asr_median_sqft", "price_to_asr_ratio",
             "asr_match_method", "asr_match_score"]
        ].head(15).to_string(index=False)
    )


if __name__ == "__main__":
    main()