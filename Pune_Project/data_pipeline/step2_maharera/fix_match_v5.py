import re
from difflib import SequenceMatcher
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
LISTINGS = ROOT / "L3_Market" / "listings" / "pune_listings_price_master.csv"
ASR = ROOT / "L3_Market" / "asr" / "asr_pune_locality_benchmark_clean.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_v5.csv"
UNMATCHED = ROOT / "L3_Market" / "listings" / "unmatched_localities_v5.csv"

NO_ASR = "__NO_ASR__"

STOP_TOKENS = {
    "nagar", "colony", "road", "wadi", "vasti", "society", "park", "phase",
    "city", "new", "old", "east", "west", "north", "south", "sector", "no",
    "panchayat", "mahanagarpalika", "pune", "maharashtra", "gaon", "village",
    "budruk", "khurd", "bk", "kd", "mil", "residential", "layout", "scheme",
    "it", "annexe", "chowk", "stop", "highway", "mala", "baug", "darshan",
    "nawayne", "navayne", "samavisht", "nagarparishad", "nagarpanchayat",
    "mahanagar", "palika", "pimpari", "chinchwad", "pcmc", "pmc",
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


ALIASES = {
    # ---- genuinely not in clean urban ASR -> do not fabricate ----
    "hinjewadi": NO_ASR,
    "hinjawadi": NO_ASR,
    "phase 3 hinjewadi": NO_ASR,
    "hinjewadi rajiv gandhi infotech park": NO_ASR,
    "hinjewadi phase 1 hinjewadi rajiv gandhi infotech park": NO_ASR,
    "hinjewadi phase 2 hinjewadi rajiv gandhi infotech park": NO_ASR,
    "hinjawadi village hinjewadi": NO_ASR,
    "eon free zone": NO_ASR,
    "marunji": NO_ASR,
    "marunji marunji village": NO_ASR,
    "marunji village": NO_ASR,
    "gahunje": NO_ASR,
    "bhukum": NO_ASR,
    "wanowrie": NO_ASR,
    "koregaon park": NO_ASR,
    "koregaon park annexe": NO_ASR,
    "pingale wasti koregaon park annexe": NO_ASR,
    "sinhgad road": NO_ASR,
    "loni kalbhor": NO_ASR,
    "urse": NO_ASR,
    "chande": NO_ASR,
    "mumbai highway": NO_ASR,
    "paud road": NO_ASR,
    "narhe": NO_ASR,
    "parvati gaon parvati darshan": NO_ASR,

    # ---- Pune City peths ----
    "erandwane": "pune city एरंडवणा",
    "erandwana": "pune city एरंडवणा",
    "bharatkunj 2 erandwane": "pune city एरंडवणा",
    "nal stop erandwane": "pune city एरंडवणा",
    "prabhat road": "pune city एरंडवणा",
    "law college road": "pune city एरंडवणा",
    "parvati": "pune city पर्वती",
    "parvati darshan": "pune city पर्वती",
    "bibwewadi": "pune city बिबवेवाडी",
    "model colony": "pune city शिवाजीनगर भांबुर्डा",
    "shivajinagar": "pune city शिवाजीनगर भांबुर्डा",
    "khadki": "pune city खडकी कॅन्टोनमेंट",
    "kasba peth": "pune city कसबा पेठ",
    "kasba": "pune city कसबा पेठ",
    "gultekdi": "pune city गुलटेकडी",
    "gultekadi": "pune city गुलटेकडी",
    "navi peth": "pune city नवी पेठ",
    "nana peth": "pune city नाना पेठ",
    "narayan peth": "pune city नारायण पेठ",
    "budhwar peth": "pune city बुधवार पेठ",
    "bhawani peth": "pune city भवानी पेठ",
    "mangalwar peth": "pune city मंगळवार पेठ",
    "raviwar peth": "pune city रविवार पेठ",
    "rasta peth": "pune city रास्ता पेठ",
    "shaniwar peth": "pune city शनिवार पेठ",
    "shukrawar peth": "pune city शुक्रवार पेठ",
    "sadashiv peth": "pune city सदाशिव पेठ",
    "somwar peth": "pune city सोमवार पेठ",
    "guruwar peth": "pune city गुरुवार पेठ",
    "ganesh peth": "pune city गणेश पेठ",
    "ghorpade peth": "pune city घोरपडे पेठ",
    "dattawadi": "pune city दत्तवाडी",
    "pune cantonment": "pune city पुणे कॅन्टोनमेंट",

    # ---- Haveli / PCMC / Mulshi / Maval aliases ----
    "hadapsar": "hadapasar",
    "hadapasar": "hadapasar",
    "mundhwa": "mundhawa",
    "mundhawa": "mundhawa",
    "bavdhan": "bavadhan bk",
    "patil nagar bavdhan": "bavadhan bk",
    "bhugaon bavdhan": "bavadhan bk",
    "mokai vasti bavdhan": "bavadhan bk",
    "chandani chowk bavdhan": "bavadhan bk",
    "shindenagar bavdhan": "bavadhan bk",
    "bhunde vasti bavdhan": "bavadhan bk",
    "bavadhan": "bavadhan bk",
    "manjari khurd": "manjri bk",
    "charholi": "chrholi",
    "kalyani nagar": "ghorapadi",
    "magarpatta": "hadapasar",
    "amanora park town hadapsar": "hadapasar",
    "satav nagar hadapsar": "hadapasar",
    "bhosale nagar hadapsar": "hadapasar",
    "gadital hadapsar": "hadapasar",
    "malwadi hadapsar": "hadapasar",
    "north hadapsar": "hadapasar",
    "shinde vasti hadapsar": "hadapasar",
    "kale padal hadapsar": "hadapasar",
    "sadhunana tupe vasti hadapsar": "hadapasar",
    "vishrantwadi": "dhanori",
    "tingre nagar": "dhanori",
    "viman nagar": "kharadi",
    "clover park viman nagar": "kharadi",
    "wadgaon sheri": "vadgaon sheri ram wadi",
    "kaspate vasti": "wakad",
    "shankar kalat nagar": "wakad",
    "kondhwa": "kondhava khurd",
    "kondhwa budruk": "kondhve budruk",
    "salunkhe vihar society kondhwa": "kondhava khurd",
    "talegaon dabhade": "talegaon",
    "yewalewadi": "yevalewadi",
    "pimple saudagar": "pimpale saudagar",
    "pimple nilakh": "pimpale nilakh",
    "pimple gurav": "pimpale gurav",
    "pimpri chinchwad": "chinchwad",
    "punawale": "punavale",
    "kate wasti punawale": "punavale",
    "tathawade": "tathavade",
    "rahatani": "rahatani kalewadi",
    "sus": "sus",
    "mahalunge": "mahalunge",
    "pisoli": "pisoli",
    "wagholi": "wagholi",
    "wagholi pmc": "wagholi",
    "wagholi khalil": "wagholi",
    "undri": "undri",
    "balewadi": "balevadi",
    "balewadi gaon": "balevadi",
    "kiwale": "kivale",
    "lohegaon": "lohgaon",
    "kutwal colony lohegaon": "lohgaon",
    "bhosari": "bhosari vibhag",
    "alandi": "alandi nagarparishad",
    "pradhikaran nigdi": "nigadi",
    "sector no 24 pradhikaran nigdi": "nigadi",
    "nere": "nerhe",
    "pan card club road west": "baner",
    "phursungi it park": "fursungi",
    "sopan baug ghorpadi": "ghorapadi",
    "kavade mala ghorpadi": "ghorapadi",
    "nibm": "undri",
    "keshav nagar": "mundhawa",
    "mohammed wadi": "hadapasar",
    "kothrud": "kothrud",
    "baner": "baner",
    "aundh": "aundh",
    "kharadi": "kharadi",
    "pashan": "pashan",
    "katraj": "katraj",
    "dhayari": "dhayari",
    "dhanori": "dhanori",
}


def assign(df, idx, row, method, score):
    df.at[idx, "asr_key"] = row["key"]
    df.at[idx, "asr_median_sqft"] = row["asr_median_sqft"]
    df.at[idx, "asr_min_sqft"] = row["asr_min_sqft"]
    df.at[idx, "asr_max_sqft"] = row["asr_max_sqft"]
    df.at[idx, "asr_taluka"] = row["asr_taluka"]
    df.at[idx, "asr_village"] = row["asr_village"]
    df.at[idx, "asr_urban_area"] = row["asr_urban_area"]
    df.at[idx, "asr_n_survey_rows"] = row["asr_n_survey_rows"]
    df.at[idx, "asr_match_method"] = method
    df.at[idx, "asr_match_score"] = round(score, 3)


def find_key_for_alias(alias_target, asr_keys):
    """Find the best ASR key for an alias target string."""
    target = norm(alias_target)
    if not target:
        return None

    # exact key
    if target in asr_keys:
        return target

    # all target tokens contained in key
    ttokens = [t for t in target.split() if len(t) >= 3 and t not in STOP_TOKENS]
    if not ttokens:
        return None

    scored = []
    for k in asr_keys:
        ktokens = set(k.split())
        if all(t in ktokens for t in ttokens):
            scored.append((k, sim(target, k) + 1.0))
        elif any(t in k for t in ttokens):
            scored.append((k, sim(target, k)))

    if not scored:
        return None

    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[0][0]


def main():
    df = pd.read_csv(LISTINGS)
    asr = pd.read_csv(ASR)

    asr = asr[asr["median_residential_sqft"].notna() & (asr["median_residential_sqft"] > 0)].copy()
    asr["v_norm"] = asr["village"].apply(norm)
    asr["u_norm"] = asr["urban_area"].fillna("").apply(norm)
    asr["key"] = (asr["v_norm"] + " " + asr["u_norm"]).str.strip()
    asr["key"] = asr["key"].str.replace(r"\s+", " ", regex=True).str.strip()

    asr_lookup = asr.groupby("key").agg(
        asr_median_sqft=("median_residential_sqft", "median"),
        asr_min_sqft=("min_residential_sqft", "min"),
        asr_max_sqft=("max_residential_sqft", "max"),
        asr_taluka=("taluka", "first"),
        asr_village=("village", "first"),
        asr_urban_area=("urban_area", "first"),
        asr_n_survey_rows=("n_survey_rows", "sum"),
    ).reset_index()

    asr_keys = asr_lookup["key"].tolist()
    key_to_row = {}
    for _, r in asr_lookup.iterrows():
        d = r.to_dict()
        d["key"] = r["key"]
        key_to_row[r["key"]] = d

    if "locality_norm" not in df.columns:
        df["locality_norm"] = df["locality_raw"].fillna("").apply(norm)
    else:
        df["locality_norm"] = df["locality_norm"].fillna("").apply(norm)

    for c in [
        "asr_key", "asr_median_sqft", "asr_min_sqft", "asr_max_sqft",
        "asr_taluka", "asr_village", "asr_urban_area",
        "asr_n_survey_rows", "asr_match_method", "asr_match_score"
    ]:
        df[c] = None

    for idx, loc in df["locality_norm"].items():
        if not loc:
            df.at[idx, "asr_match_method"] = "no_asr_rate"
            continue

        # 1) Alias (explicit)
        if loc in ALIASES:
            target = ALIASES[loc]
            if target == NO_ASR:
                df.at[idx, "asr_match_method"] = "no_asr_rate"
                continue
            k = find_key_for_alias(target, asr_keys)
            if k is not None:
                assign(df, idx, key_to_row[k], "alias_match", max(sim(loc, k), 0.9))
            else:
                df.at[idx, "asr_match_method"] = "no_asr_rate"
            continue

        # 2) Exact key
        if loc in key_to_row:
            assign(df, idx, key_to_row[loc], "exact", 1.0)
            continue

        # 3) Substring match
        best_k, best_score = None, 0.0
        for k in asr_keys:
            if len(k) >= 4 and (k in loc or loc in k):
                sc = sim(loc, k)
                if sc > best_score:
                    best_score, best_k = sc, k
        if best_k and best_score >= 0.75:
            assign(df, idx, key_to_row[best_k], "substring", best_score)
            continue

        # 4) Token overlap (ignore generic tokens)
        loc_tokens = {t for t in loc.split() if len(t) >= 4 and t not in STOP_TOKENS}
        best_k, best_score = None, 0.0
        if loc_tokens:
            for k in asr_keys:
                kt = {t for t in k.split() if len(t) >= 4 and t not in STOP_TOKENS}
                common = loc_tokens & kt
                if common:
                    overlap = len(common) / max(len(loc_tokens), 1)
                    sc = max(sim(loc, k), 0.8) * overlap
                    if sc > best_score:
                        best_score, best_k = sc, k
        if best_k and best_score >= 0.5:
            assign(df, idx, key_to_row[best_k], "token", best_score)
            continue

        # 5) Fuzzy
        best_k, best_score = None, 0.0
        for k in asr_keys:
            sc = sim(loc, k)
            if sc > best_score:
                best_score, best_k = sc, k
        if best_k and best_score >= 0.82:
            assign(df, idx, key_to_row[best_k], "fuzzy", best_score)
            continue

        df.at[idx, "asr_match_method"] = "no_asr_rate"

    df["asr_available"] = df["asr_median_sqft"].notna() & (df["asr_median_sqft"] > 0)

    mask = df["asr_available"] & df["price_per_sqft"].notna() & (df["asr_median_sqft"] > 0)
    df["price_to_asr_ratio"] = None
    df.loc[mask, "price_to_asr_ratio"] = (
        df.loc[mask, "price_per_sqft"] / df.loc[mask, "asr_median_sqft"]
    ).round(3)

    def band(row):
        if not row["asr_available"]:
            return "no_asr_benchmark"
        r = row["price_to_asr_ratio"]
        if pd.isna(r):
            return "unknown"
        if r > 1.3:
            return "above_asr"
        if r < 0.9:
            return "below_asr"
        return "near_asr"

    df["price_band"] = df.apply(band, axis=1)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")

    matched = int(df["asr_available"].sum())
    print(f"Wrote {len(df)} rows -> {OUT}")
    print(f"ASR available: {matched} / {len(df)} ({matched / len(df) * 100:.1f}%)")
    print("\nMatch methods:\n", df["asr_match_method"].value_counts().to_string())
    print("\nPrice bands:\n", df["price_band"].value_counts().to_string())

    un = df[~df["asr_available"]].copy()
    top_un = un["locality_raw"].fillna("unknown").value_counts().head(50)
    top_un.to_csv(UNMATCHED, encoding="utf-8-sig")
    print("\nTop unmatched after v5:\n", top_un.to_string())

    print("\nSample matched:")
    cols = [
        "locality_raw", "asr_village", "asr_urban_area",
        "price_per_sqft", "asr_median_sqft", "price_to_asr_ratio",
        "asr_match_method"
    ]
    print(df[df["asr_available"]][cols].head(20).to_string(index=False))

    # sanity check: previously bad match
    gokul = df[df["locality_raw"].fillna("").str.contains("Gokul Nagar", case=False)]
    if not gokul.empty:
        print("\nGokul Nagar check:")
        print(gokul[cols].to_string(index=False))


if __name__ == "__main__":
    main()