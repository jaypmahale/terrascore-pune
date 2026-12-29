import pandas as pd
import os
import warnings

warnings.filterwarnings('ignore')

print("1. Loading master properties...")
props = pd.read_csv('L3_Market/pune_properties_final_master.csv')

print("2. Loading Census file...")
census_path = 'L5_Socio_Civic/census_2011.csv'
census = pd.read_csv(census_path)

# We know the exact columns from your output!
ward_col = 'Ward Name'
pop_col = 'TOT_P'

print(f"Merging on Ward column: '{ward_col}' using Population: '{pop_col}'")

# Clean up names for a better match (convert to uppercase and strip spaces)
census[ward_col] = census[ward_col].astype(str).str.strip().str.upper()
props['name_clean'] = props['name'].astype(str).str.strip().str.upper()

# Extract just the Ward Name and Total Population
census_features = census[[ward_col, pop_col]].rename(columns={ward_col: 'name_clean', pop_col: 'ward_population'})

# Merge
merged = pd.merge(props, census_features, on='name_clean', how='left')

# Fill missing census data with the median population of Pune wards
median_pop = merged['ward_population'].median()
merged['ward_population'] = merged['ward_population'].fillna(median_pop)

# Save the ULTIMATE dataset
output_path = 'L3_Market/PUNE_ULTIMATE_DATASET.csv'
merged.drop(columns=['name_clean']).to_csv(output_path, index=False)

print(f"\nSUCCESS! The Ultimate Dataset is saved to {output_path}")
print("\nDataset shape:", merged.shape)

# Show preview
print(merged[['name_property', 'name', 'ward_population', 'avg_aqi', 'dist_metro_km']].head())