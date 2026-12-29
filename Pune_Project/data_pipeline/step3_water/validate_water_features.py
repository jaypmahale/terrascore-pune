from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
IN = ROOT / "L3_Market" / "listings" / "pune_master_with_water_v2.csv"


def main():
    df = pd.read_csv(IN, low_memory=False)

    if "legacy_avg_water_level_m" in df.columns:
        old = pd.to_numeric(df["legacy_avg_water_level_m"], errors="coerce")
        new = pd.to_numeric(df["depth_idw_m"], errors="coerce")
        diff = (new - old).abs()
        print("legacy vs new depth correlation:", round(old.corr(new), 3))
        print("median abs diff m:", round(diff.median(), 2))
        print("rows diff > 2m:", int((diff > 2).sum()))

    if "legacy_avg_level_change_m" in df.columns:
        old_c = pd.to_numeric(df["legacy_avg_level_change_m"], errors="coerce")
        new_c = pd.to_numeric(df["chg_idw_m"], errors="coerce")
        print("legacy vs new chg correlation:", round(old_c.corr(new_c), 3))
        print("median abs diff chg:", round((new_c - old_c).abs().median(), 2))

    print("\ncrisis counts:")
    for c in ["is_water_crisis_zone", "is_water_crisis_zone_45", "is_water_crisis_zone_65"]:
        if c in df.columns:
            print(c, df[c].value_counts().to_dict())

    print("\nwater_stress_band:\n", df["water_stress_band"].value_counts().to_string())


if __name__ == "__main__":
    main()