from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
V2 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v2.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v3.csv"

EXTRA_PINCODE = {
    "bopodi": "411020",
    "wanwadi": "411040",
    "vanwadi": "411040",
    "choviswadi": "411020",
    "khadki": "411003",
    "kalas": "411005",
    "kirkatwadi": "411024",
    "khadakwasla": "411024",
}


def clean_pincode(x):
    if pd.isna(x):
        return None
    s = str(x).strip()
    if s.endswith(".0"):
        s = s[:-2]
    if s in ("", "nan", "None"):
        return None
    return s


def main():
    df = pd.read_csv(V2)

    if "locality_norm" not in df.columns:
        df["locality_norm"] = df["locality_raw"].astype(str).str.lower().str.strip()
    else:
        df["locality_norm"] = df["locality_norm"].astype(str).str.lower().str.strip()

    # --- cast pincode_proxy to object before assigning strings ---
    if "pincode_proxy" not in df.columns:
        df["pincode_proxy"] = None

    df["pincode_proxy"] = df["pincode_proxy"].apply(clean_pincode).astype("object")

    # Fill missing pincodes
    missing_pin = df["pincode_proxy"].isna()
    filled = 0
    for idx in df[missing_pin].index:
        loc = str(df.at[idx, "locality_norm"])
        for k, v in EXTRA_PINCODE.items():
            if k in loc:
                df.at[idx, "pincode_proxy"] = v
                filled += 1
                break

    print(f"Filled extra pincodes: {filled}")
    print("Pincode proxy assigned:", df["pincode_proxy"].notna().sum(), "/", len(df))

    # --- continuous supply risk score ---
    df["maharera_risk_score"] = (
        0.5 * pd.to_numeric(df.get("maharera_delayed_share"), errors="coerce").fillna(0)
        + 0.3 * pd.to_numeric(df.get("maharera_overdue_share"), errors="coerce").fillna(0)
        + 0.2 * pd.to_numeric(df.get("maharera_sold_out_share"), errors="coerce").fillna(0)
    ).round(3)

    # --- pincode-level risk percentile ---
    pin_level = df.drop_duplicates(subset=["pincode_proxy"]).copy()
    pin_level = pin_level[pin_level["pincode_proxy"].notna()].copy()

    pin_level["maharera_risk_percentile"] = (
        pin_level["maharera_risk_score"].rank(pct=True).round(3)
    )

    # keep only needed columns to merge
    pin_small = pin_level[[
        "pincode_proxy", "maharera_risk_percentile"
    ]].copy()

    df = df.drop(columns=["maharera_risk_percentile"], errors="ignore")
    df = df.merge(pin_small, on="pincode_proxy", how="left")

    # flag based on relative percentile, not absolute
    df["maharera_supply_risk_flag"] = (
        df["maharera_risk_percentile"].fillna(0) >= 0.70
    )

    def tier(p):
        if pd.isna(p):
            return "unknown"
        if p >= 0.85:
            return "high"
        if p >= 0.60:
            return "medium"
        if p >= 0.30:
            return "low"
        return "very_low"

    df["maharera_supply_risk_tier"] = df["maharera_risk_percentile"].apply(tier)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")

    print(f"Wrote {len(df)} rows -> {OUT}")
    print("Pincode proxy assigned:", df["pincode_proxy"].notna().sum())
    print("MahaRERA matched:", df["maharera_n_projects"].notna().sum())
    print("\nSupply risk flag:\n", df["maharera_supply_risk_flag"].value_counts().to_string())
    print("\nRisk tier:\n", df["maharera_supply_risk_tier"].value_counts().to_string())

    print("\nPincode-level risk ranking (top 15):")
    pin_rank = (
        pin_level[[
            "pincode_proxy", "maharera_n_projects", "maharera_delayed_share",
            "maharera_overdue_share", "maharera_sold_out_share",
            "maharera_risk_score", "maharera_risk_percentile"
        ]]
        .drop_duplicates()
        .sort_values("maharera_risk_percentile", ascending=False)
    )
    print(pin_rank.head(15).to_string(index=False))

    print("\nPincode-level risk ranking (bottom 10):")
    print(pin_rank.tail(10).to_string(index=False))

    print("\nMissing pincode sample:")
    miss = df[df["pincode_proxy"].isna()]
    if not miss.empty:
        print(miss["locality_raw"].value_counts().head(20).to_string())
    else:
        print("None")


if __name__ == "__main__":
    main()