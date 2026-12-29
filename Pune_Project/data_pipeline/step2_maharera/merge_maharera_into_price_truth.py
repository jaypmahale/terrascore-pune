from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
PRICE = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_final.csv"
PIN_SUM = ROOT / "L3_Market" / "maharera" / "maharera_pune_pincode_summary.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera.csv"


def main():
    df = pd.read_csv(PRICE)
    pin = pd.read_csv(PIN_SUM)

    if "pincode_proxy" not in df.columns:
        raise SystemExit("pincode_proxy not found in price truth master")

    df["pincode_proxy"] = df["pincode_proxy"].astype(str).str.strip()
    pin["pincode"] = pin["pincode"].astype(str).str.replace(r"\.0$", "", regex=True).str.strip()

    keep_cols = [
        "pincode", "n_projects", "n_units", "avg_sold_ratio",
        "delayed_share", "overdue_share", "avg_delay_days",
        "total_complaints", "complaints_per_100_units",
        "median_carpet_sqft", "sold_out_share",
    ]
    keep_cols = [c for c in keep_cols if c in pin.columns]

    pin_small = pin[keep_cols].copy().rename(columns={
        c: f"maharera_{c}" for c in keep_cols if c != "pincode"
    })

    merged = df.merge(pin_small, left_on="pincode_proxy", right_on="pincode", how="left")
    merged = merged.drop(columns=["pincode"], errors="ignore")

    merged["maharera_supply_risk_flag"] = (
        (merged["maharera_delayed_share"].fillna(0) > 0.25)
        | (merged["maharera_overdue_share"].fillna(0) > 0.15)
        | (merged["maharera_sold_out_share"].fillna(0) > 0.30)
    )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    merged.to_csv(OUT, index=False, encoding="utf-8-sig")

    matched = merged["maharera_n_projects"].notna().sum()
    print(f"Wrote {len(merged)} rows -> {OUT}")
    print(f"MahaRERA pincode matched: {matched} / {len(merged)} ({matched / len(merged) * 100:.1f}%)")
    print("\nSupply risk flag:\n", merged["maharera_supply_risk_flag"].value_counts().to_string())

    print("\nSample:")
    print(merged[[
        "locality_raw", "pincode_proxy", "price_per_sqft", "benchmark_sqft",
        "benchmark_source", "price_band_final",
        "maharera_n_projects", "maharera_delayed_share",
        "maharera_overdue_share", "maharera_sold_out_share"
    ]].head(10).to_string(index=False))


if __name__ == "__main__":
    main()