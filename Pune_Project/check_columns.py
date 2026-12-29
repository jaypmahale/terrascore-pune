import pandas as pd

df = pd.read_csv('L3_Market/PUNE_ULTIMATE_FINAL_V2.csv')
print("Total Columns:", len(df.columns))
print("\nAll Columns:")
for col in df.columns:
    if 'price' in col.lower() or 'cost' in col.lower() or 'lakh' in col.lower():
        print(" ->", col)