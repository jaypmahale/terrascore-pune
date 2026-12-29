from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
FM = ROOT / "L3_Market" / "pune_properties_final_master.csv"
V4 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v4.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_master_enriched_v1.csv"


def s(x):
    if pd.isna(x):
        return "nan"
    return str(x).strip().lower()


def n(x):
    if pd.isna(x):
        return "nan"
    try:
        return f"{round(float(x), 2):.2f}"
    except Exception:
        return s(x)


def key_df(df, name_col, loc_col, area_col, bhk_col, bath_col, price_col, rating_col, price_inr=False):
    out = pd.DataFrame()
    out["k_name"] = df[name_col].apply(s)
    out["k_loc"] = df[loc_col].apply(s)
    out["k_area"] = df[area_col].apply(n)
    out["k_bhk"] = df[bhk_col].apply(s)
    out["k_bath"] = df[bath_col].apply(n)
    if price_inr:
        out["k_price"] = df[price_col].apply(lambda x: n(pd.to_numeric(x, errors="coerce") / 100000.0))
    else:
        out["k_price"] = df[price_col].apply(n)
    out["k_rating"] = df[rating_col].apply(n)
    out["key"] = (
        out["k_name"] + "|" + out["k_loc"] + "|" + out["k_area"] + "|" +
        out["k_bhk"] + "|" + out["k_bath"] + "|" + out["k_price"] + "|" + out["k_rating"]
    )
    out["occ"] = out.groupby("key").cumcount()
    return out[["key", "occ"]]


def main():
    fm = pd.read_csv(FM, low_memory=False)
    v4 = pd.read_csv(V4, low_memory=False)

    print("final_master rows:", len(fm), "| v4 rows:", len(v4))

    fm_keys = key_df(fm, "name_property", "location", "area_sqft", "bhk",
                     "bathroom", "price_lakhs", "rating", price_inr=False)
    v4_keys = key_df(v4, "project_name", "locality_raw", "area_sqft", "bhk",
                     "bathrooms", "price_inr", "rating", price_inr=True)

    fm = pd.concat([fm.reset_index(drop=True), fm_keys], axis=1)
    v4 = pd.concat([v4.reset_index(drop=True), v4_keys], axis=1)

    enrich_cols = [
        "latitude", "longitude", "clean_location", "extracted_builder",
        "name", "prabhag", "name_mr", "ward_distance_km",
        "station_name_left", "avg_aqi", "avg_pm25", "avg_pm10",
        "dist_to_station_km", "station_name_right",
        "avg_water_level_m", "avg_level_change_m", "dist_to_well_km",
        "max_daily_rain_mm", "dist_to_grid_km",
        "dist_metro_km", "nearest_metro",
        "dist_hospital_km", "dist_school_km",
        "builder_keyword", "risk_score", "total_complaints",
    ]
    enrich_cols = [c for c in enrich_cols if c in fm.columns]

    fm_small = fm[["key", "occ"] + enrich_cols].copy()

    merged = v4.merge(fm_small, on=["key", "occ"], how="left", suffixes=("", "_fm"))

    matched = merged["latitude"].notna().sum()
    print(f"Matched enrichment by key+occ: {matched} / {len(merged)}")

    if matched < len(merged):
        miss = merged[merged["latitude"].isna()]
        print("\nUnmatched sample:")
        print(miss[["project_name", "locality_raw", "area_sqft", "bhk", "price_inr"]].head(15).to_string(index=False))
        print("\nUnmatched key sample:")
        print(miss[["key", "occ"]].head(10).to_string(index=False))

    rename_map = {
        "avg_aqi": "legacy_avg_aqi",
        "avg_pm25": "legacy_avg_pm25",
        "avg_pm10": "legacy_avg_pm10",
        "dist_to_station_km": "legacy_dist_to_station_km",
        "avg_water_level_m": "legacy_avg_water_level_m",
        "avg_level_change_m": "legacy_avg_level_change_m",
        "dist_to_well_km": "legacy_dist_to_well_km",
        "max_daily_rain_mm": "legacy_max_daily_rain_mm",
        "dist_to_grid_km": "legacy_dist_to_grid_km",
        "dist_metro_km": "legacy_dist_metro_km",
        "nearest_metro": "legacy_nearest_metro",
        "dist_hospital_km": "legacy_dist_hospital_km",
        "dist_school_km": "legacy_dist_school_km",
        "builder_keyword": "legacy_builder_keyword",
        "risk_score": "legacy_builder_risk_score",
        "total_complaints": "legacy_total_complaints",
    }
    merged = merged.rename(columns=rename_map)

    merged = merged.drop(columns=[c for c in ["key", "occ"] if c in merged.columns])

    OUT.parent.mkdir(parents=True, exist_ok=True)
    merged.to_csv(OUT, index=False, encoding="utf-8-sig")
    print(f"\nWrote {len(merged)} rows -> {OUT}")

    print("\nNon-null counts:")
    for c in [
        "latitude", "longitude", "name", "prabhag",
        "legacy_avg_aqi", "legacy_avg_water_level_m",
        "legacy_avg_level_change_m", "legacy_dist_to_well_km",
        "legacy_dist_metro_km", "legacy_dist_hospital_km", "legacy_dist_school_km",
    ]:
        if c in merged.columns:
            print(f"  {c}: {merged[c].notna().sum()}")


if __name__ == "__main__":
    main()