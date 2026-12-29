import hashlib
import re
from difflib import SequenceMatcher
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
V3 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v3.csv"
MAHARERA = ROOT / "L3_Market" / "maharera" / "maharera_pune_projects.csv"
BUILDERS = ROOT / "L3_Market" / "maharera" / "maharera_pune_builder_features_robust.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v4.csv"
PROV = ROOT / "data_pipeline" / "provenance.csv"

EXTRA_PINCODE = {
    "mohammed wadi": "411028",
    "nyati county mohammed wadi": "411028",
    "raheja vista mohammed wadi": "411028",
    "handewadi": "411028",
    "eon free zone": "411057",
    "kaspate vasti": "411057",
    "gahunje": "412106",
    "wadgaon sheri": "411014",
    "phursungi": "412308",
    "rahatani": "411017",
    "bhukum": "412115",
    "warje": "411058",
    "loni kalbhor": "412201",
    "nere": "412115",
    "mamurdi": "412101",
    "urse": "410507",
    "dudulgaon": "412105",
    "parvati gaon parvati darshan": "411030",
    "parvati darshan": "411030",
    "uruli devachi": "412308",
    "mhasoba nagar keshav nagar": "411036",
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
    df = pd.read_csv(V3)
    mh = pd.read_csv(MAHARERA, low_memory=False)
    bf = pd.read_csv(BUILDERS)

    print("V3 rows:", len(df), "| MahaRERA:", len(mh), "| robust builders:", len(bf))

    # --- 1) Fill missing pincodes ---
    df["pincode_proxy"] = df["pincode_proxy"].apply(
        lambda x: None if pd.isna(x) else str(x).replace(".0", "").strip() or None
    )
    missing = df["pincode_proxy"].isna()
    filled = 0
    for idx in df[missing].index:
        loc = norm(df.at[idx, "locality_raw"])
        if loc in EXTRA_PINCODE:
            df.at[idx, "pincode_proxy"] = EXTRA_PINCODE[loc]
            filled += 1
    print(f"Extra pincodes filled: {filled}")
    print("Pincode proxy assigned:", df["pincode_proxy"].notna().sum())

    # --- 2) project_id hash ---
    def make_project_id(row):
        key = f"{norm(row.get('project_name'))}|{norm(row.get('locality_raw'))}"
        return hashlib.md5(key.encode()).hexdigest()[:12]

    df["project_id"] = df.apply(make_project_id, axis=1)

    # --- 3) direct project_name -> MahaRERA join for builder risk ---
    mh["name_norm"] = mh["project_name"].apply(norm)
    mh_lookup = {}
    for _, r in mh.iterrows():
        if r["name_norm"] and len(r["name_norm"]) >= 4:
            mh_lookup.setdefault(r["name_norm"], []).append(r)

    bf["builder_norm"] = bf["builder_name"].apply(norm)
    bf_lookup = dict(zip(bf["builder_norm"], bf["builder_risk_score_smoothed"]))
    bf_count = dict(zip(bf["builder_norm"], bf["builder_project_count"]))

    new_cols = [
        "maharera_project_matched", "maharera_project_name_matched",
        "maharera_builder_name_matched", "maharera_builder_risk_score_smoothed",
        "maharera_builder_project_count", "maharera_project_delay_days",
        "maharera_project_status", "maharera_project_sold_ratio",
        "maharera_project_is_delayed", "maharera_project_is_overdue",
        "maharera_project_match_score",
    ]
    for c in new_cols:
        df[c] = None

    matched_count = 0
    for idx, row in df.iterrows():
        lp = norm(row.get("project_name"))
        if not lp or len(lp) < 4:
            df.at[idx, "maharera_project_matched"] = False
            continue

        mh_row, score = None, 0.0
        if lp in mh_lookup:
            mh_row = mh_lookup[lp][0]
            score = 1.0
        else:
            best = 0.0
            best_row = None
            for name_norm, rows_list in mh_lookup.items():
                if abs(len(name_norm) - len(lp)) > 15:
                    continue
                sc = sim(lp, name_norm)
                if sc > best:
                    best = sc
                    best_row = rows_list[0]
            if best >= 0.85:
                mh_row, score = best_row, best

        if mh_row is not None:
            df.at[idx, "maharera_project_matched"] = True
            df.at[idx, "maharera_project_name_matched"] = mh_row.get("project_name")
            df.at[idx, "maharera_builder_name_matched"] = mh_row.get("builder_name")
            bn = norm(mh_row.get("builder_name"))
            df.at[idx, "maharera_builder_risk_score_smoothed"] = bf_lookup.get(bn)
            df.at[idx, "maharera_builder_project_count"] = bf_count.get(bn)
            df.at[idx, "maharera_project_delay_days"] = mh_row.get("delay_days")
            df.at[idx, "maharera_project_status"] = mh_row.get("status_derived")
            df.at[idx, "maharera_project_sold_ratio"] = mh_row.get("sold_ratio")
            df.at[idx, "maharera_project_is_delayed"] = mh_row.get("is_delayed_gt_90")
            df.at[idx, "maharera_project_is_overdue"] = mh_row.get("is_overdue")
            df.at[idx, "maharera_project_match_score"] = round(score, 3)
            matched_count += 1
        else:
            df.at[idx, "maharera_project_matched"] = False

    print(f"Listing->MahaRERA project matched: {matched_count} / {len(df)}")

    # --- 4) dedup check ---
    dup = df.duplicated(subset=["project_name", "locality_raw", "area_sqft", "price_inr"], keep=False)
    df["is_duplicate_content"] = dup
    print(f"Duplicate content rows: {dup.sum()}")

    # --- 5) save v4 ---
    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")
    print(f"Wrote {len(df)} rows -> {OUT}")

    # --- 6) provenance for listing master ---
    listing_master = ROOT / "L3_Market" / "listings" / "pune_listings_price_master.csv"
    if listing_master.exists():
        h = hashlib.sha256(listing_master.read_bytes()).hexdigest()
        prov_row = {
            "dataset": "Pune Listings Price Master",
            "source_org": "pune_real_estate_clean.xlsx (99acres Pune)",
            "url": "unknown (public dataset - confirm license)",
            "date_retrieved": "unknown",
            "licence": "unknown",
            "rows": 2400,
            "columns": "listing_id,project_name,locality_raw,locality_norm,area_sqft,bhk,bathrooms,rating,price_inr,price_per_sqft",
            "spatial_resolution": "locality (no coordinates)",
            "temporal_resolution": "static snapshot (no date)",
            "sha256": h,
            "notes": "99acres Pune listing data; no per-row date/source; confirm license before publishing",
            "file_path": str(listing_master),
        }
        PROV.parent.mkdir(parents=True, exist_ok=True)
        if PROV.exists():
            p = pd.read_csv(PROV, encoding="utf-8-sig")
            p = p[p["dataset"] != prov_row["dataset"]] if "dataset" in p.columns else p
            p = pd.concat([p, pd.DataFrame([prov_row])], ignore_index=True)
        else:
            p = pd.DataFrame([prov_row])
        p.to_csv(PROV, index=False, encoding="utf-8-sig")
        print("Provenance logged for listing master")

    # --- 7) summary ---
    print("\n=== SUMMARY ===")
    print(f"Total rows: {len(df)}")
    print(f"MahaRERA project matched: {matched_count}")
    print(f"Builder risk available: {df['maharera_builder_risk_score_smoothed'].notna().sum()}")
    print(f"Project-level delay available: {df['maharera_project_delay_days'].notna().sum()}")
    print(f"Pincode proxy assigned: {df['pincode_proxy'].notna().sum()}")
    print(f"ASR available: {df['asr_available'].sum() if 'asr_available' in df.columns else 'N/A'}")
    print(f"Duplicates: {dup.sum()}")

    sample = df[df["maharera_project_matched"] == True][[
        "project_name", "locality_raw", "pincode_proxy", "price_per_sqft",
        "maharera_project_name_matched", "maharera_builder_name_matched",
        "maharera_builder_risk_score_smoothed", "maharera_project_delay_days",
        "maharera_project_status", "maharera_project_match_score"
    ]].head(15)
    print("\nSample matched listings:")
    print(sample.to_string(index=False))


if __name__ == "__main__":
    main()