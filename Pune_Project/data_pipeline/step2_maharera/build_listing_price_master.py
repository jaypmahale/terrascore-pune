import hashlib
import re
from datetime import date
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
XLSX = ROOT / "L3_Market" / "pune_real_estate_clean.xlsx"
OUT_DIR = ROOT / "L3_Market" / "listings"
OUT_MASTER = OUT_DIR / "pune_listings_price_master.csv"
OUT_LOCS = OUT_DIR / "pune_unique_localities.csv"


def norm_text(s):
    if pd.isna(s):
        return ""
    s = str(s).strip().lower()
    s = re.sub(r"[^a-z0-9\u0900-\u097F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def to_num(s):
    if pd.isna(s):
        return None
    t = str(s).replace(",", "").strip()
    m = re.search(r"(\d+(?:\.\d+)?)", t)
    return float(m.group(1)) if m else None


def pick_col(df, candidates):
    cols = {c.strip().lower(): c for c in df.columns}
    for cand in candidates:
        if cand in cols:
            return cols[cand]
    for cand in candidates:
        for k, v in cols.items():
            if cand in k:
                return v
    return None


def main():
    df = pd.read_excel(XLSX)
    print("Input shape:", df.shape)
    print("Input columns:", df.columns.tolist())

    c_name = pick_col(df, ["name_property", "project_name", "name", "title"])
    c_loc = pick_col(df, ["location", "locality", "area", "society"])
    c_area = pick_col(df, ["area_sqft", "area", "carpet_area", "builtup_area"])
    c_price = pick_col(df, ["price_lakhs", "price", "price_inr", "cost"])
    c_bhk = pick_col(df, ["bhk", "bedroom", "bedrooms"])
    c_bath = pick_col(df, ["bathroom", "bathrooms", "bath"])
    c_rating = pick_col(df, ["rating"])

    print("Detected columns:", {
        "name": c_name, "locality": c_loc, "area": c_area,
        "price": c_price, "bhk": c_bhk, "bath": c_bath, "rating": c_rating
    })

    out = pd.DataFrame()
    out["source"] = "pune_real_estate_clean.xlsx"
    out["retrieved"] = date.today().isoformat()

    out["listing_id"] = [
        hashlib.md5(f"{df.at[i, c_name] if c_name else ''}|{df.at[i, c_loc] if c_loc else ''}|{i}".encode()).hexdigest()[:12]
        for i in df.index
    ]

    out["project_name"] = df[c_name].astype(str).str.strip() if c_name else None
    out["locality_raw"] = df[c_loc].astype(str).str.strip() if c_loc else None
    out["locality_norm"] = out["locality_raw"].apply(norm_text)
    out["area_sqft"] = df[c_area].apply(to_num) if c_area else None
    out["bhk"] = df[c_bhk].astype(str).str.strip() if c_bhk else None
    out["bathrooms"] = df[c_bath].apply(to_num) if c_bath else None
    out["rating"] = df[c_rating].apply(to_num) if c_rating else None

    raw_price = df[c_price].apply(to_num) if c_price else pd.Series([None] * len(df))
    # assume lakhs by default (99acres style)
    mult = 100000.0
    if c_price and "cr" in c_price.lower():
        mult = 10000000.0
    out["price_inr"] = raw_price * mult

    mask = out["price_inr"].notna() & out["area_sqft"].notna() & (out["area_sqft"] > 0)
    out["price_per_sqft"] = None
    out.loc[mask, "price_per_sqft"] = (out.loc[mask, "price_inr"] / out.loc[mask, "area_sqft"]).round(2)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT_MASTER, index=False, encoding="utf-8-sig")

    print(f"\nWrote {len(out)} rows -> {OUT_MASTER}")
    print(f"price_per_sqft valid: {out['price_per_sqft'].notna().sum()}/{len(out)}")
    print("median price_per_sqft:", out["price_per_sqft"].median())
    print("min/max:", out["price_per_sqft"].min(), out["price_per_sqft"].max())

    loc_counts = out["locality_norm"].value_counts()
    loc_df = loc_counts.reset_index()
    loc_df.columns = ["locality_norm", "listing_count"]
    loc_df.to_csv(OUT_LOCS, index=False, encoding="utf-8-sig")
    print(f"\nUnique normalized localities: {len(loc_df)} -> {OUT_LOCS}")
    print(loc_df.head(30).to_string(index=False))
    print("\nHead:\n", out.head(5).to_string())


if __name__ == "__main__":
    main()