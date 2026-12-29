from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
V4 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v4.csv"


def main():
    df = pd.read_csv(V4)
    fails = []
    warns = []

    # 1) duplicate listing_id
    dup_id = df["listing_id"].duplicated().sum()
    if dup_id > 0:
        fails.append(f"duplicate listing_id = {dup_id}")

    # 2) fully empty columns
    empty_cols = df.columns[df.isna().all()].tolist()
    if empty_cols:
        warns.append(f"fully empty columns = {empty_cols}")

    # 3) price ranges
    bad_price = df[df["price_per_sqft"].notna() & (df["price_per_sqft"] <= 0)].shape[0]
    if bad_price:
        fails.append(f"{bad_price} rows with price_per_sqft <= 0")

    # 4) area ranges
    bad_area = df[df["area_sqft"].notna() & (df["area_sqft"] <= 100)].shape[0]
    if bad_area:
        warns.append(f"{bad_area} rows with area_sqft <= 100")

    # 5) extreme price_per_sqft
    ext_hi = df[df["price_per_sqft"] > 90000].shape[0]
    ext_lo = df[df["price_per_sqft"] < 500].shape[0]
    if ext_hi:
        warns.append(f"{ext_hi} rows price_per_sqft > 90000")
    if ext_lo:
        warns.append(f"{ext_lo} rows price_per_sqft < 500")

    # 6) every row has locality
    no_loc = df["locality_raw"].isna().sum()
    if no_loc:
        fails.append(f"{no_loc} rows with no locality_raw")

    # 7) benchmark coverage
    no_bench = df["benchmark_sqft"].isna().sum()
    if no_bench:
        fails.append(f"{no_bench} rows with no benchmark_sqft")

    # 8) duplicate content
    dup_c = df.duplicated(subset=["project_name", "locality_raw", "area_sqft", "price_inr"]).sum()
    if dup_c:
        warns.append(f"{dup_c} duplicate content rows")

    # 9) pincode coverage
    no_pin = df["pincode_proxy"].isna().sum()
    if no_pin:
        warns.append(f"{no_pin} rows with no pincode_proxy")

    # 10) benchmark confidence
    print("benchmark_confidence:")
    print(df["benchmark_confidence"].value_counts().to_string())

    # 11) supply risk
    if "maharera_supply_risk_flag" in df.columns:
        print("\nmaharera_supply_risk_flag:")
        print(df["maharera_supply_risk_flag"].value_counts().to_string())

    # 12) MahaRERA direct match rate
    if "maharera_project_matched" in df.columns:
        print("\nmaharera_project_matched:")
        print(df["maharera_project_matched"].value_counts().to_string())

    print(f"\nRows: {len(df)} | Columns: {len(df.columns)}")
    if fails:
        print("\nFAILS:")
        for f in fails:
            print("  -", f)
    else:
        print("\nNO HARD FAILS")

    if warns:
        print("\nWARNINGS:")
        for w in warns:
            print("  -", w)


if __name__ == "__main__":
    main()