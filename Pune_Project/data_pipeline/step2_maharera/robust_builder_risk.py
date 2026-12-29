from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
BUILDERS = ROOT / "L3_Market" / "maharera" / "maharera_pune_builder_features.csv"
OUT = ROOT / "L3_Market" / "maharera" / "maharera_pune_builder_features_robust.csv"


def main():
    b = pd.read_csv(BUILDERS)
    print("All builders:", len(b))

    multi = b[b["builder_project_count"] >= 2].copy()
    print("Multi-project builders:", len(multi))

    # Smoothed risk: shrink single/double-project builders toward 0.15 prior
    prior = 0.15
    prior_weight = 2.0
    multi["builder_risk_score_smoothed"] = (
        multi["builder_risk_score"] * multi["builder_project_count"]
        + prior * prior_weight
    ) / (multi["builder_project_count"] + prior_weight)

    multi["builder_risk_score_smoothed"] = multi["builder_risk_score_smoothed"].round(3)

    # Add extreme delay flag
    multi["builder_extreme_delay_flag"] = multi["builder_max_delay_days"].fillna(0) > 1500

    multi.to_csv(OUT, index=False, encoding="utf-8-sig")
    print(f"Wrote {len(multi)} multi-project builders -> {OUT}")

    print("\nTop 15 multi-project builders by smoothed risk:")
    print(
        multi.sort_values("builder_risk_score_smoothed", ascending=False)[
            [
                "builder_name",
                "builder_project_count",
                "builder_avg_delay_days",
                "builder_delayed_share",
                "builder_overdue_share",
                "builder_risk_score_smoothed",
                "builder_extreme_delay_flag",
            ]
        ].head(15).to_string(index=False)
    )


if __name__ == "__main__":
    main()