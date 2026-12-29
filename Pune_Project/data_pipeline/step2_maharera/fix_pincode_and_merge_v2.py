from pathlib import Path
import re
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
V7 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_v7.csv"
PIN_MAP = ROOT / "L3_Market" / "maharera" / "pincode_locality_map.csv"
PIN_SUM = ROOT / "L3_Market" / "maharera" / "maharera_pune_pincode_summary.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v2.csv"

# Manual locality -> pincode overrides for major Pune localities
MANUAL_LOCALITY_PINCODE = {
    "hinjewadi": "411057",
    "hinjawadi": "411057",
    "marunji": "411057",
    "wakad": "411057",
    "tathawade": "411057",
    "punawale": "412106",
    "ravet": "412101",
    "thergaon": "411033",
    "pimple saudagar": "411027",
    "pimple nilakh": "411027",
    "pimple gurav": "411017",
    "pimpri": "411017",
    "chinchwad": "411019",
    "nigdi": "411044",
    "akurdi": "411044",
    "bhosari": "411039",
    "moshi": "412105",
    "dighi": "411015",
    "chikhali": "411062",
    "kiwale": "412101",
    "balewadi": "411045",
    "baner": "411045",
    "aundh": "411007",
    "pashan": "411008",
    "bavdhan": "411021",
    "kothrud": "411038",
    "karve nagar": "411052",
    "erandwane": "411004",
    "deccan": "411004",
    "shivajinagar": "411005",
    "model colony": "411016",
    "kharadi": "411014",
    "viman nagar": "411014",
    "wagholi": "412207",
    "lohegaon": "411032",
    "dhanori": "411015",
    "vishrantwadi": "411015",
    "tingre nagar": "411032",
    "hadapsar": "411028",
    "magarpatta": "411028",
    "amanora": "411028",
    "mundhwa": "411036",
    "keshav nagar": "411036",
    "kondhwa": "411048",
    "nibm": "411048",
    "undri": "411060",
    "pisoli": "411060",
    "wanowrie": "411040",
    "koregaon park": "411001",
    "kalyani nagar": "411006",
    "yerawada": "411006",
    "bibwewadi": "411037",
    "katraj": "411046",
    "dhayari": "411041",
    "sinhgad road": "411030",
    "narhe": "411041",
    "nanded": "411041",
    "manjari": "412307",
    "charholi": "412105",
    "alandi": "412105",
    "talegaon": "410507",
    "lonavala": "410401",
    "sus": "411021",
    "mahalunge": "411045",
    "mahalunge": "411045",
    "khadki": "411003",
    "kirkatwadi": "411024",
    "khadakwasla": "411024",
    "holkarwadi": "411028",
    "shewalewadi": "412307",
    "hadapsar": "411028",
    "ghorapadi": "411001",
    "ghorpadi": "411001",
}


def norm(s):
    if pd.isna(s):
        return ""
    s = str(s).lower()
    s = re.sub(r"[^a-z0-9\u0900-\u097F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def build_locality_pincode_lookup():
    lookup = {}
    if PIN_MAP.exists():
        pm = pd.read_csv(PIN_MAP, dtype=str)
        for _, r in pm.iterrows():
            pin = str(r.get("pincode", "")).strip()
            if not pin:
                continue
            locs = str(r.get("primary_localities", "") or "")
            for part in re.split(r"[,/;|]", locs):
                n = norm(part)
                if n and len(n) >= 3:
                    lookup[n] = pin
    for k, v in MANUAL_LOCALITY_PINCODE.items():
        lookup[norm(k)] = v
    return lookup


def assign_pincode(loc_norm, lookup):
    if not loc_norm:
        return None
    if loc_norm in lookup:
        return lookup[loc_norm]

    tokens = [t for t in loc_norm.split() if len(t) >= 4]
    # exact token in map
    for k, v in lookup.items():
        if k in loc_norm or loc_norm in k:
            return v
    # token overlap
    for t in tokens:
        for k, v in lookup.items():
            kt = k.split()
            if t in kt:
                return v
    # fuzzy
    from difflib import SequenceMatcher
    best, best_score = None, 0.0
    for k, v in lookup.items():
        sc = SequenceMatcher(None, loc_norm, k).ratio()
        if sc > best_score:
            best_score, best = sc, v
    if best_score >= 0.82:
        return best
    return None


def main():
    df = pd.read_csv(V7)
    if "locality_norm" not in df.columns:
        df["locality_norm"] = df["locality_raw"].fillna("").apply(norm)
    else:
        df["locality_norm"] = df["locality_norm"].fillna("").apply(norm)

    lookup = build_locality_pincode_lookup()
    print("Locality->pincode lookup entries:", len(lookup))

    # Drop any previous bad pincode_proxy if present
    if "pincode_proxy" in df.columns:
        df = df.drop(columns=["pincode_proxy"])

    df["pincode_proxy"] = df["locality_norm"].apply(lambda x: assign_pincode(x, lookup))
    print("Pincode proxy assigned:", df["pincode_proxy"].notna().sum(), "/", len(df))

    # Pincode peer median from ASR matched rows with pincode
    matched = df[(df["asr_available"] == True) & df["pincode_proxy"].notna()].copy()
    pincode_median = matched.groupby("pincode_proxy").agg(
        pincode_asr_median_sqft=("asr_median_sqft", "median"),
        pincode_asr_n=("asr_median_sqft", "count"),
    ).reset_index()
    df = df.merge(pincode_median, on="pincode_proxy", how="left")

    # Benchmark fields
    df["benchmark_sqft"] = df["asr_median_sqft"]
    df["benchmark_source"] = "none"
    df["benchmark_confidence"] = "low"

    df.loc[df["asr_available"] == True, "benchmark_source"] = "asr_exact_or_alias"
    df.loc[df["asr_available"] == True, "benchmark_confidence"] = "high"

    m_pin = (df["asr_available"] == False) & df["pincode_asr_median_sqft"].notna()
    df.loc[m_pin, "benchmark_sqft"] = df.loc[m_pin, "pincode_asr_median_sqft"]
    df.loc[m_pin, "benchmark_source"] = "pincode_peer_median"
    df.loc[m_pin, "benchmark_confidence"] = "medium"

    # global fallback for remaining
    global_median = matched["asr_median_sqft"].median()
    m_global = df["benchmark_sqft"].isna()
    df.loc[m_global, "benchmark_sqft"] = global_median
    df.loc[m_global, "benchmark_source"] = "global_peer_median"
    df.loc[m_global, "benchmark_confidence"] = "very_low"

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

    # Merge MahaRERA pincode summary
    pin = pd.read_csv(PIN_SUM)
    pin["pincode"] = pin["pincode"].astype(str).str.replace(r"\.0$", "", regex=True).str.strip()
    keep = [
        "pincode", "n_projects", "n_units", "avg_sold_ratio",
        "delayed_share", "overdue_share", "avg_delay_days",
        "total_complaints", "complaints_per_100_units",
        "median_carpet_sqft", "sold_out_share",
    ]
    keep = [c for c in keep if c in pin.columns]
    pin_small = pin[keep].rename(columns={c: f"maharera_{c}" for c in keep if c != "pincode"})

    df = df.merge(pin_small, left_on="pincode_proxy", right_on="pincode", how="left")
    df = df.drop(columns=["pincode"], errors="ignore")

    df["maharera_supply_risk_flag"] = (
        (df["maharera_delayed_share"].fillna(0) > 0.25)
        | (df["maharera_overdue_share"].fillna(0) > 0.15)
        | (df["maharera_sold_out_share"].fillna(0) > 0.30)
    )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")

    print(f"Wrote {len(df)} rows -> {OUT}")
    print("Pincode proxy assigned:", df["pincode_proxy"].notna().sum())
    print("MahaRERA pincode matched:", df["maharera_n_projects"].notna().sum())
    print("\nTop pincode proxies:\n", df["pincode_proxy"].value_counts().head(15).to_string())
    print("\nbenchmark_source:\n", df["benchmark_source"].value_counts().to_string())
    print("\nSupply risk flag:\n", df["maharera_supply_risk_flag"].value_counts().to_string())
    print("\nSample:\n", df[[
        "locality_raw", "pincode_proxy", "asr_village", "benchmark_sqft",
        "benchmark_source", "price_band_final",
        "maharera_n_projects", "maharera_delayed_share",
        "maharera_overdue_share", "maharera_sold_out_share"
    ]].head(20).to_string(index=False))


if __name__ == "__main__":
    main()