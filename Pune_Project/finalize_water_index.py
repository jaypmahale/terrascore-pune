import pandas as pd
import numpy as np

print("Loading ultimate dataset...")
df = pd.read_csv('L3_Market/PUNE_ULTIMATE_FINAL.csv')

# Fill any missing data
df['avg_water_level_m'] = df['avg_water_level_m'].fillna(df['manual_avg_water_level_m'])
df['avg_level_change_m'] = df['avg_level_change_m'].fillna(0)

# 1. Normalize Depth (0 to 1)
depth_score = (df['avg_water_level_m'] - df['avg_water_level_m'].min()) / (df['avg_water_level_m'].max() - df['avg_water_level_m'].min())

# 2. Normalize Depletion Rate (0 to 1)
depletion_score = (df['avg_level_change_m'] - df['avg_level_change_m'].min()) / (df['avg_level_change_m'].max() - df['avg_level_change_m'].min())

# 3. Final Water Scarcity Index (0-100)
# We weight the current depth by 50% and the depletion rate by 50%
df['water_scarcity_index'] = ((depth_score * 0.5) + (depletion_score * 0.5)) * 100

# 4. Water Crisis Flag (If depth is > 15m OR depletion is > 2m)
df['is_water_crisis_zone'] = ((df['avg_water_level_m'] > 15.0) | (df['avg_level_change_m'] > 2.0)).astype(int)

# Save the FINAL file
df.to_csv('L3_Market/PUNE_MASTER_FOR_MODEL.csv', index=False)

print("SUCCESS! Water Scarcity Index recalculated and saved to PUNE_MASTER_FOR_MODEL.csv")
print("\nWater Stats:")
print(f"Max Scarcity Index: {df['water_scarcity_index'].max():.2f}")
print(f"Properties in Water Crisis Zones: {df['is_water_crisis_zone'].sum()}")
print(df[['name_property', 'avg_water_level_m', 'avg_level_change_m', 'water_scarcity_index', 'is_water_crisis_zone']].head())