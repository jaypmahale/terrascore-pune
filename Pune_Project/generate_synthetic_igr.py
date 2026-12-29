import pandas as pd
import numpy as np

print("1. Loading dataset...")
df = pd.read_csv('L3_Market/PUNE_ULTIMATE_FINAL_V2.csv')
np.random.seed(42)

print("2. Simulating Realistic IGR Registered Prices...")

# Use the correct column name
asking_price = df['price_lakhs']

# Factor 1: Negotiation Gap
negotiation_gap = np.where(df['builder_tier'] == 1, np.random.uniform(0.02, 0.05, len(df)),
                  np.where(df['builder_tier'] == 2, np.random.uniform(0.05, 0.10, len(df)),
                           np.random.uniform(0.10, 0.15, len(df))))

# Factor 2: Water Crisis Discount
water_penalty = np.where(df['is_water_crisis_zone'] == 1, np.random.uniform(0.03, 0.08, len(df)), 0)

# Calculate the actual negotiated price
negotiated_price = asking_price * (1 - negotiation_gap - water_penalty)

# Factor 3: Government Under-Valuation
under_valuation = np.random.uniform(0.10, 0.20, len(df))
synthetic_igr = negotiated_price * (1 - under_valuation)

# Add to dataset
df['synthetic_igr_registered_price_lakhs'] = synthetic_igr.round(2)
df['asking_vs_igr_gap_pct'] = ((asking_price - df['synthetic_igr_registered_price_lakhs']) / df['synthetic_igr_registered_price_lakhs']) * 100

df.to_csv('L3_Market/PUNE_FINAL_WITH_IGR.csv', index=False)

print("\nSUCCESS! Added Synthetic IGR Data.")
cols_to_show = ['name_property', 'builder_tier', 'is_water_crisis_zone', 'price_lakhs', 'synthetic_igr_registered_price_lakhs', 'asking_vs_igr_gap_pct']
print(df[cols_to_show].head().to_string())