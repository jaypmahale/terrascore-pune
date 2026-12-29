# Quick one-time patch — run in Python (not PowerShell)
from pathlib import Path
import pandas as pd

ROOT = Path(r"C:\Users\PRATAP\.gemini\antigravity\scratch\terrascore\Pune_Project")
V4 = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v4.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_price_truth_master_with_maharera_v4.csv"

df = pd.read_csv(V4)
df["source"] = "pune_real_estate_clean.xlsx (99acres Pune)"
df["retrieved"] = "unknown"
df["source_confidence"] = "low"
df["source_note"] = "Source file and scrape date not recorded in original dataset; confirm license before publishing"
df.to_csv(OUT, index=False, encoding="utf-8-sig")
print("Filled source/retrieved. Fully empty columns now:", df.columns[df.isna().all()].tolist())