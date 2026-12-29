import re
from pathlib import Path
import pandas as pd

ROOT = Path(r"C:\Users\PRATAP\.gemini\antigravity\scratch\terrascore\Pune_Project")
V4 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v4.csv"

PHASE_RE = re.compile(r"\b(phase|ph)\s*[- ]?\s*(\d+|i+v?|iv|v)\b", re.I)


def extract_phase(s):
    if pd.isna(s):
        return None
    m = PHASE_RE.search(str(s))
    return m.group(2).lower() if m else None


def main():
    df = pd.read_csv(V4)

    df["maharera_match_quality"] = "none"
    m = df["maharera_project_match_score"].notna()
    df.loc[m & (df["maharera_project_match_score"] >= 0.99), "maharera_match_quality"] = "exact"
    df.loc[m & (df["maharera_project_match_score"] >= 0.95) & (df["maharera_project_match_score"] < 0.99), "maharera_match_quality"] = "high"
    df.loc[m & (df["maharera_project_match_score"] >= 0.85) & (df["maharera_project_match_score"] < 0.95), "maharera_match_quality"] = "medium"

    # Phase mismatch check
    def phase_mismatch(row):
        if not row.get("maharera_project_matched"):
            return False
        lp = extract_phase(row.get("project_name"))
        mp = extract_phase(row.get("maharera_project_name_matched"))
        if lp and mp and lp != mp:
            return True
        return False

    df["maharera_phase_mismatch"] = df.apply(phase_mismatch, axis=1)

    df.to_csv(V4, index=False, encoding="utf-8-sig")

    print("Match quality:\n", df["maharera_match_quality"].value_counts().to_string())
    print("\nPhase mismatch flag:\n", df["maharera_phase_mismatch"].value_counts().to_string())

    mm = df[df["maharera_phase_mismatch"]]
    if not mm.empty:
        print("\nPhase-mismatched rows (sample):")
        print(mm[["project_name", "maharera_project_name_matched", "maharera_project_match_score"]].head(10).to_string(index=False))


if __name__ == "__main__":
    main()