from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
IN = ROOT / "L3_Market" / "listings" / "pune_master_with_water_v1.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_master_with_water_v2.csv"


def main():
    df = pd.read_csv(IN, low_memory=False)
    ws = pd.to_numeric(df["ws_idw"], errors="coerce")

    df["is_water_crisis_zone_45"] = ws >= 45.0
    df["is_water_crisis_zone_65"] = ws >= 65.0
    df["is_water_crisis_zone"] = df["is_water_crisis_zone_45"]

    p90 = ws.quantile(0.90)
    p75 = ws.quantile(0.75)
    p50 = ws.quantile(0.50)

    def band(x):
        if pd.isna(x):
            return "unknown"
        if x >= p90:
            return "top_10pct"
        if x >= p75:
            return "top_25pct"
        if x >= p50:
            return "median_plus"
        return "low"

    df["water_stress_band"] = ws.apply(band)
    df["ws_idw_p50"] = round(p50, 1)
    df["ws_idw_p75"] = round(p75, 1)
    df["ws_idw_p90"] = round(p90, 1)
    df["water_crisis_rule"] = "ws_idw >= 45 (Semi-Critical or Over-Exploited)"

    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")

    print(f"Wrote {len(df)} rows -> {OUT}")
    print("is_water_crisis_zone (>=45):\n", df["is_water_crisis_zone"].value_counts().to_string())
    print("is_water_crisis_zone_65:\n", df["is_water_crisis_zone_65"].value_counts().to_string())
    print("water_stress_band:\n", df["water_stress_band"].value_counts().to_string())
    print("\nTop 10 highest ws_idw rows:")
    print(df.sort_values("ws_idw", ascending=False)[[
        "project_name", "locality_raw", "depth_idw_m", "chg_idw_m",
        "ws_idw", "water_stress_tier"
    ]].head(10).to_string(index=False))


if __name__ == "__main__":
    main()