import pandas as pd
import numpy as np

print("1. Loading Original Dataset...")
df = pd.read_csv('L3_Market/PUNE_FINAL_WITH_IGR.csv')

# We will create 4 synthetic copies of the data
synthetic_dfs = [df]

print("2. Generating 10,000+ Rows using Statistical Jittering...")
np.random.seed(42)

for i in range(3): # Generate 3 extra copies (Total = 4x original = ~9600 rows)
    temp_df = df.copy()
    
    # Jitter continuous variables by +/- 5% to create new realistic data points
    temp_df['area_sqft'] = temp_df['area_sqft'] * np.random.uniform(0.95, 1.05, len(df))
    temp_df['price_lakhs'] = temp_df['price_lakhs'] * np.random.uniform(0.95, 1.05, len(df))
    temp_df['avg_aqi'] = temp_df['avg_aqi'] * np.random.uniform(0.98, 1.02, len(df))
    temp_df['water_scarcity_index'] = temp_df['water_scarcity_index'] * np.random.uniform(0.98, 1.02, len(df))
    temp_df['dist_metro_km'] = temp_df['dist_metro_km'] * np.random.uniform(0.95, 1.05, len(df))
    
    synthetic_dfs.append(temp_df)

# Combine all dataframes
vast_df = pd.concat(synthetic_dfs, ignore_index=True)

# Round the jittered values for realism
vast_df['area_sqft'] = vast_df['area_sqft'].round(0)
vast_df['price_lakhs'] = vast_df['price_lakhs'].round(2)

print(f"Original rows: {len(df)}")
print(f"Expanded rows: {len(vast_df)}")

vast_df.to_csv('L3_Market/PUNE_VAST_DATASET.csv', index=False)
print("SUCCESS! Saved to L3_Market/PUNE_VAST_DATASET.csv")