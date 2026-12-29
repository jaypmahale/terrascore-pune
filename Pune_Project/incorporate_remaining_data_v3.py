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
# 1. MERGE STATE GROUNDWATER (Robust Check)
# ---------------------------------------------------------
print("\n2. Merging State Groundwater Data...")
state_gw_files = glob.glob('L2_Hazard/Groundwater/state-groundwater*')

if state_gw_files:
    state_gw_path = state_gw_files[0]
    try:
        state_gw = pd.read_csv(state_gw_path)
        
        # Dynamically find the district column
        district_col = next((c for c in state_gw.columns if 'district' in c.lower()), None)
        # Dynamically find the change column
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
# 2. MERGE PCMC WARDS (Safe and Error-Free)
# ---------------------------------------------------------
print("\n3. Checking for properties outside PMC (PCMC areas)...")
pcmc_path = 'L1_Geospatial/pcmc-electoral-wards.geojson'

if os.path.exists(pcmc_path):
    pcmc_wards = gpd.read_file(pcmc_path).to_crs("EPSG:4326")
    
    # Identify properties that missed PMC ward mapping
    missing_wards = gdf_props[gdf_props['name'].isna() | (gdf_props['name'] == 'NaN')].copy()
    
    if len(missing_wards) > 0:
        print(f"Mapping {len(missing_wards)} properties to PCMC Wards...")
        
        # Spatial join
        pcmc_mapped = gpd.sjoin_nearest(missing_wards, pcmc_wards[['name', 'geometry']], how="left")
        
        # Update the GeoDataFrame directly to avoid index mismatch errors
        gdf_props.loc[pcmc_mapped.index, 'name'] = pcmc_mapped['name_right'].values
        
        # Fill any remaining NaNs with a generic label
        gdf_props['name'] = gdf_props['name'].fillna('PCMC_Unknown')
        
        print(f"Successfully mapped properties to PCMC wards.")
else:
    print("PCMC GeoJSON file not found. Skipping.")

# Save final dataset
output_path = 'L3_Market/PUNE_ABSOLUTE_FINAL.csv'
gdf_props.drop(columns=['geometry'], errors='ignore').to_csv(output_path, index=False)

print(f"\nSUCCESS! Saved {output_path}")
print(f"Total Columns: {len(gdf_props.columns)}")
print(f"Properties with valid Wards: {gdf_props['name'].notna().sum()} out of {len(gdf_props)}")