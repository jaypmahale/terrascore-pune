import pandas as pd
import geopandas as gpd
import glob
import os
import warnings

warnings.filterwarnings('ignore')

print("1. Loading Masterpiece Dataset...")
df = pd.read_csv('L3_Market/PUNE_FINAL_MASTERPIECE.csv')
gdf_props = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.longitude, df.latitude), crs="EPSG:4326")

# ---------------------------------------------------------
# 1. MERGE STATE GROUNDWATER
# ---------------------------------------------------------
print("\n2. Merging State Groundwater Data...")
state_gw_files = glob.glob('L2_Hazard/Groundwater/state-groundwater*')

if state_gw_files:
    state_gw_path = state_gw_files[0]
    try:
        state_gw = pd.read_csv(state_gw_path)
        district_col = next((c for c in state_gw.columns if 'district' in c.lower()), None)
        change_col = next((c for c in state_gw.columns if 'diff' in c.lower() or 'change' in c.lower()), None)
        
        if district_col and change_col:
            pune_state_gw = state_gw[state_gw[district_col].str.contains('Pune', case=False, na=False)]
            avg_state_change = pune_state_gw[change_col].mean()
            
            if pd.notna(avg_state_change):
                df['state_gw_change_m'] = avg_state_change
                print(f"Added state groundwater average change: {avg_state_change:.2f} m")
            else:
                print("State groundwater data for Pune was empty or NaN. Skipping feature.")
        else:
            print("Could not identify columns in state groundwater file. Skipping.")
    except Exception as e:
        print(f"Error reading state groundwater file: {e}")
else:
    print("State groundwater file not found. Skipping.")

# ---------------------------------------------------------
# 2. MERGE PCMC WARDS (Bulletproof Method)
# ---------------------------------------------------------
print("\n3. Checking for properties outside PMC (PCMC areas)...")
pcmc_path = 'L1_Geospatial/pcmc-electoral-wards.geojson'

if os.path.exists(pcmc_path):
    pcmc_wards = gpd.read_file(pcmc_path).to_crs("EPSG:4326")
    
    # Identify properties that missed PMC ward mapping
    missing_wards = gdf_props[gdf_props['name'].isna() | (gdf_props['name'] == 'NaN')].copy()
    
    if len(missing_wards) > 0:
        print(f"Mapping {len(missing_wards)} properties to PCMC Wards...")
        
        # Reset index so we can track which property belongs to which row
        missing_wards = missing_wards.reset_index()
        
        # Spatial join
        pcmc_mapped = gpd.sjoin_nearest(missing_wards, pcmc_wards[['name', 'geometry']], how="left")
        
        # Drop duplicates: if a property matched 2 wards, just keep the first one
        pcmc_mapped = pcmc_mapped.drop_duplicates(subset=['index'], keep='first')
        
        # Create a dictionary map: {original_row_index: PCMC_Ward_Name}
        pcmc_dict = pcmc_mapped.set_index('index')['name_right'].to_dict()
        
        # Apply the dictionary to the main dataframe
        df['name'] = df['name'].fillna(pcmc_dict)
        
        # Fill any remaining NaNs
        df['name'] = df['name'].fillna('PCMC_Unknown')
        print(f"Successfully mapped properties to PCMC wards.")
else:
    print("PCMC GeoJSON file not found. Skipping.")

# Save final dataset
output_path = 'L3_Market/PUNE_ABSOLUTE_FINAL.csv'
df.to_csv(output_path, index=False)

print(f"\nSUCCESS! Saved {output_path}")
print(f"Total Columns: {len(df.columns)}")
print(f"Properties with valid Wards: {df['name'].notna().sum()} out of {len(df)}")