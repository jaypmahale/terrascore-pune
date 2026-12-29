import pandas as pd

print("Loading datasets...")
props = pd.read_csv('L3_Market/pune_properties_infra.csv')
builders = pd.read_csv('L3_Market/builder_risk_processed.csv')

# We will extract the first word of the property name as a proxy for the builder
props['builder_keyword'] = props['name_property'].astype(str).str.split().str[0].str.lower()

# Assuming your builder risk file has a 'developer' column
builders['builder_keyword'] = builders['developer'].astype(str).str.split().str[0].str.lower()

# Drop duplicates in builders just in case
builders = builders.drop_duplicates(subset=['builder_keyword'])

# Merge
merged = pd.merge(props, builders[['builder_keyword', 'risk_score', 'total_complaints']], on='builder_keyword', how='left')

# Fill missing builder risk with 0 (we assume unknown builders are neutral)
merged['risk_score'] = merged['risk_score'].fillna(0)
merged['total_complaints'] = merged['total_complaints'].fillna(0)

merged.to_csv('L3_Market/pune_properties_final_master.csv', index=False)
print(f"Successfully merged Builder Risk. Dataset size: {len(merged)}")