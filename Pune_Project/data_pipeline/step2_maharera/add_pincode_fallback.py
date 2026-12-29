from pathlib import Path
import re
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
V7 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_v7.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_final.csv"

# Manual pincode overrides for top unmatched clusters
# Used only to group peers when ASR is not published for that locality.
MANUAL_PINCODE = {
    "hinjewadi": "411057",
    "hinjawadi": "411057",
    "phase 3 hinjewadi": "411057",
    "hinjewadi rajiv gandhi infotech park": "411057",
    "hinjewadi phase 1 hinjewadi rajiv gandhi infotech park": "411057",
    "hinjewadi phase 2 hinjewadi rajiv gandhi infotech park": "411057",
    "hinjawadi village hinjewadi": "411057",
    "eon free zone": "411057",
    "marunji": "411057",
    "marunji marunji village": "411057",
    "marunji village": "411057",
    "sinhgad road": "411030",
    "wanowrie": "411040",
    "fatima nagar wanowrie": "411040",
    "gahunje": "412106",
    "koregaon park": "411001",
    "koregaon park annexe": "411001",
    "pingale wasti koregaon park annexe": "411001",
    "bhukum": "412115",
    "loni kalbhor": "412201",
    "bhekrai nagar": "411028",
    "dashrath nagar bhekrai nagar": "411028",
    "urse": "412101",
    "narhe": "411041",
    "paud road": "411038",
    "mumbai highway": "411038",
    "chande": "412105",
    "nagar road": "411014",
    "laxmi nagar": "411040",
}


def norm(s):
    if pd.isna(s):
        return ""
    s = str(s).lower()
    s = re.sub(r"[^a-z0-9\u0900-\u097F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def main():
    df = pd.read_csv(V7)

    if "locality_norm" not in df.columns:
        df["locality_norm"] = df["locality_raw"].fillna("").apply(norm)
    else:
        df["locality_norm"] = df["locality_norm"].fillna("").apply(norm)

    # --- derive a pincode proxy ---
    if "pincode" not in df.columns:
        df["pincode"] = None

    df["pincode_proxy"] = df["pincode"]

    # 1. For rows without ASR, try manual pincode override
    no_asr = df["asr_available"] == False
    for idx, loc in df.loc[no_asr, "locality_norm"].items():
        if pd.isna(df.at[idx, "pincode_proxy"]) or df.at[idx, "pincode_proxy"] in ("", None):
            if loc in MANUAL_PINCODE:
                df.at[idx, "pincode_proxy"] = MANUAL_PINCODE[loc]

    # 2. For rows with ASR, we can also try matching the asr_taluka to a pincode
    taluka_to_pincode = {
        "haveli": "411001",       # broad Pune City proxy
        "mulshi": "411057",
        "khed": "410501",
        "maval": "412105",
        "shirur": "412210",
        "daund": "413801",
        "purandar": "412301",
        "bhor": "412206",
        "velha": "412213",
        "junnar": "412409",
        "ambegaon": "412401",
        "indapur": "413132",
        "baramati": "413102",
    }
    for idx, row in df.iterrows():
        if pd.isna(df.at[idx, "pincode_proxy"]) or df.at[idx, "pincode_proxy"] in ("", None):
            tal = str(row.get("asr_taluka", "") or "").strip().lower()
            if tal in taluka_to_pincode:
                df.at[idx, "pincode_proxy"] = taluka_to_pincode[tal]

    # --- compute pincode_peer_median from ASR-matched rows ---
    matched = df[df["asr_available"] == True].copy()
    matched = matched[matched["pincode_proxy"].notna() & (matched["pincode_proxy"] != "")]

    pincode_median = matched.groupby("pincode_proxy").agg(
        pincode_asr_median_sqft=("asr_median_sqft", "median"),
        pincode_asr_n=("asr_median_sqft", "count"),
    ).reset_index()

    df = df.merge(pincode_median, on="pincode_proxy", how="left")

    # --- taluka-level peer median as a second fallback ---
    taluka_median = matched[matched["asr_taluka"].notna()].groupby("asr_taluka").agg(
        taluka_asr_median_sqft=("asr_median_sqft", "median"),
        taluka_asr_n=("asr_median_sqft", "count"),
    ).reset_index()
    df = df.merge(taluka_median, on="asr_taluka", how="left")

    # --- benchmark_source / confidence / benchmark_sqft ---
    df["benchmark_source"] = "none"
    df["benchmark_confidence"] = "low"
    df["benchmark_sqft"] = df["asr_median_sqft"]

    # ASR exact/alias
    df.loc[df["asr_available"] == True, "benchmark_source"] = "asr_exact_or_alias"
    df.loc[df["asr_available"] == True, "benchmark_confidence"] = "high"

    # pincode peer median fallback
    m_pincode = (df["asr_available"] == False) & df["pincode_asr_median_sqft"].notna()
    df.loc[m_pincode, "benchmark_sqft"] = df.loc[m_pincode, "pincode_asr_median_sqft"]
    df.loc[m_pincode, "benchmark_source"] = "pincode_peer_median"
    df.loc[m_pincode, "benchmark_confidence"] = "medium"

    # taluka peer median fallback
    m_taluka = (df["asr_available"] == False) & df["benchmark_sqft"].isna() & df["taluka_asr_median_sqft"].notna()
    df.loc[m_taluka, "benchmark_sqft"] = df.loc[m_taluka, "taluka_asr_median_sqft"]
    df.loc[m_taluka, "benchmark_source"] = "taluka_peer_median"
    df.loc[m_taluka, "benchmark_confidence"] = "low"

    # global median last resort
    global_median = matched["asr_median_sqft"].median()
    m_global = df["benchmark_sqft"].isna()
    df.loc[m_global, "benchmark_sqft"] = global_median
    df.loc[m_global, "benchmark_source"] = "global_peer_median"
    df.loc[m_global, "benchmark_confidence"] = "very_low"

    # --- ratio + band ---
    mask = df["price_per_sqft"].notna() & df["benchmark_sqft"].notna() & (df["benchmark_sqft"] > 0)
    df["price_to_benchmark_ratio"] = None
    df.loc[mask, "price_to_benchmark_ratio"] = (
        df.loc[mask, "price_per_sqft"] / df.loc[mask, "benchmark_sqft"]
    ).round(3)

    def band(r):
        if pd.isna(r):
            return "no_benchmark"
        if r > 1.3:
            return "above_benchmark"
        if r < 0.9:
            return "below_benchmark"
        return "near_benchmark"

    df["price_band_final"] = df["price_to_benchmark_ratio"].apply(band)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")

    total = len(df)
    with_asr = (df["asr_available"] == True).sum()
    with_benchmark = df["benchmark_sqft"].notna().sum()
    print(f"Wrote {total} rows -> {OUT}")
    print(f"ASR exact/alias: {with_asr} / {total} ({with_asr/total*100:.1f}%)")
    print(f"Benchmark available: {with_benchmark} / {total} ({with_benchmark/total*100:.1f}%)")
    print("\nbenchmark_source:\n", df["benchmark_source"].value_counts().to_string())
    print("\nbenchmark_confidence:\n", df["benchmark_confidence"].value_counts().to_string())
    print("\nfinal price bands:\n", df["price_band_final"].value_counts().to_string())


if __name__ == "__main__":
    main()