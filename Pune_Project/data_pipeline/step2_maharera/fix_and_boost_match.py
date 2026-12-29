import re
from difflib import SequenceMatcher
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
V2 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_v2.csv"
ASR = ROOT / "L3_Market" / "asr" / "asr_pune_locality_benchmark.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_v3.csv"
UNMATCHED = ROOT / "L3_Market" / "listings" / "unmatched_localities_v3.csv"

# Add entries after inspecting ASR names from Step 1.
# Each alias maps normalized listing locality -> list of ASR token candidates.
ALIASES = {
    "hinjewadi": ["hinjawadi", "hinjewadi", "marunji", "maan"],
    "hinjawadi": ["hinjawadi", "hinjewadi"],
    "nibm": ["kondhwa", "undri"],
    "keshav nagar": ["mundhwa", "hadapsar"],
    "mohammed wadi": ["hadapsar"],
    "bavdhan": ["bavdhan"],
    "manjari khurd": ["manjari"],
    "charholi": ["charholi"],
    "sinhgad road": ["sinhgad"],
    "kalyani nagar": ["kalyani nagar", "kalyani"],
    "magarpatta": ["magarpatta", "hadapsar"],
    "wanowrie": ["wanowrie", "wanawadi"],
    "marunji": ["marunji"],
    "marunji marunji": ["marunji"],
    "vishrantwadi": ["vishrantwadi"],
    "viman nagar": ["viman nagar", "viman"],
    "kondhwa": ["kondhwa"],
    "koregaon park": ["koregaon park"],
    "talegaon dabhade": ["talegaon dabhade", "talegaon"],
    "gahunje": ["gahunje"],
    "bhukum": ["bhukum"],
    "pisoli": ["pisoli"],
    "mahalunge": ["mahalunge"],
    "wagholi": ["wagholi"],
    "pimpri chinchwad": ["pimpri", "chinchwad"],
    "pimpri": ["pimpri"],
    "chinchwad": ["chinchwad"],
}


def norm(s):
    if pd.isna(s):
        return ""
    s = str(s).lower()
    s = re.sub(r"[^a-z0-9\u0900-\u097F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def sim(a, b):
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a, b).ratio()


def main():
    df = pd.read_csv(V2)
    asr = pd.read_csv(ASR)

    asr["v_norm"] = asr["village"].apply(norm)
    asr["u_norm"] = asr["urban_area"].fillna("").apply(norm)
    asr["key"] = (asr["v_norm"] + " " + asr["u_norm"]).str.strip()

    asr_lookup = asr.groupby("key").agg(
        asr_median_sqft=("median_residential_sqft", "median"),
        asr_min_sqft=("min_residential_sqft", "min"),
        asr_max_sqft=("max_residential_sqft", "max"),
        asr_taluka=("taluka", "first"),
        asr_village=("village", "first"),
        asr_urban_area=("urban_area", "first"),
    ).reset_index()

    asr_keys = asr_lookup["key"].tolist()
    asr_key_map = dict(zip(asr_lookup["key"], asr_lookup["asr_median_sqft"]))

    # 1) Relabel v1 fallback matches
    mask_fallback = df["asr_median_sqft"].notna() & (df["asr_match_method"] == "unmatched")
    df.loc[mask_fallback, "asr_match_method"] = "fallback_v1"
    df.loc[mask_fallback, "asr_match_score"] = 0.5

    # 2) Try alias + token + fuzzy for remaining unknown
    unknown = df["asr_median_sqft"].isna()
    for idx in df[unknown].index:
        loc = norm(df.at[idx, "locality_raw"])
        if not loc:
            continue

        candidates = []
        if loc in ALIASES:
            candidates.extend(ALIASES[loc])

        # token match: any alias token in ASR key
        tokens = [t for t in re.findall(r"[a-z0-9]+", loc) if len(t) >= 4]
        for k in asr_keys:
            ktokens = set(re.findall(r"[a-z0-9]+", k))
            if tokens and any(t in ktokens for t in tokens):
                candidates.append(k)

        best_key = None
        best_score = 0.0
        for k in set(candidates):
            sc = sim(loc, k)
            if loc in ALIASES and any(a in k for a in ALIASES[loc]):
                sc = max(sc, 0.9)
            if sc > best_score:
                best_score = sc
                best_key = k

        # fuzzy fallback
        if best_score < 0.8:
            for k in asr_keys:
                sc = sim(loc, k)
                if sc > best_score:
                    best_score = sc
                    best_key = k

        if best_key and best_score >= 0.8:
            row = asr_lookup[asr_lookup["key"] == best_key].iloc[0]
            df.at[idx, "asr_key"] = best_key
            df.at[idx, "asr_match_score"] = round(best_score, 3)
            df.at[idx, "asr_match_method"] = "alias_token" if best_score >= 0.9 else "fuzzy2"
            df.at[idx, "asr_median_sqft"] = row["asr_median_sqft"]
            df.at[idx, "asr_min_sqft"] = row["asr_min_sqft"]
            df.at[idx, "asr_max_sqft"] = row["asr_max_sqft"]
            df.at[idx, "asr_taluka"] = row["asr_taluka"]
            df.at[idx, "asr_village"] = row["asr_village"]
            df.at[idx, "asr_urban_area"] = row["asr_urban_area"]

    # Recompute ratio and band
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
    print("\nMatch methods:\n", df["asr_match_method"].value_counts().to_string())
    print("\nPrice bands:\n", df["price_band"].value_counts().to_string())

    un = df[df["asr_median_sqft"].isna()].copy()
    top_un = un["locality_raw"].fillna("unknown").value_counts().head(50)
    top_un.to_csv(UNMATCHED, encoding="utf-8-sig")
    print("\nTop unmatched after v3:\n", top_un.to_string())


if __name__ == "__main__":
    main()