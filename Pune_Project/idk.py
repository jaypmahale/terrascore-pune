import pandas as pd

# Load your advanced dataset
df = pd.read_csv('L3_Market/PUNE_ADVANCED_DATASET.csv')

# Clean and extract unique localities
localities = df['location'].dropna().str.strip().unique()

# Save to CSV
pd.DataFrame({'locality': localities}).to_csv('L3_Market/pune_localities_for_igr.csv', index=False)

print(f"Generated {len(localities)} unique localities.")
print("First 15 localities:", localities[:15])