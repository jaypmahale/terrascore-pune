import pandas as pd
import geopandas as gpd
import glob
import warnings

warnings.filterwarnings('ignore')

print("1. Loading Masterpiece Dataset...")
df = pd.read_csv('L3_Market/PUNE_FINAL_MASTERPIECE.csv')
gdf_props = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.longitude, df.latitude), crs="EPSG:4326")

# ---------------------------------------------------------
# 1. MERGE STATE GROUNDWATER
# ---------------------------------------------------------
print("\n2. Merging State Groundwater Data...")
# Use glob to find the file regardless of its exact name
state_gw_files = glob.glob('L2_Hazard/Groundwater/state-groundwater*')

if state_gw_files:
    state_gw_path = state_gw_files[0]
    print(f"Found file: {state_gw_path}")
    try:
        state_gw = pd.read_csv(state_gw_path)
        # Filter for Pune
        if 'district_name' in state_gw.columns:
            pune_state_gw = state_gw[state_gw['district_name'].str.contains('Pune', case=False, na=False)]
        elif 'District' in state_gw.columns:
            pune_state_gw = state_gw[state_gw['District'].str.contains('Pune', case=False, na=False)]
        else:
            pune_state_gw = state_gw
            
        if 'level_diff' in pune_state_gw.columns:
            avg_state_change = pune_state_gw['level_diff'].mean()
            df['state_gw_change_m'] = avg_state_change
            print(f"Added state groundwater average change: {avg_state_change:.2f} m")
        else:
            print("Column 'level_diff' not found in state groundwater file.")
    except Exception as e:
        print(f"Error reading state groundwater file: {e}")
else:
    print("State groundwater file not found. Skipping.")

# ---------------------------------------------------------
# 2. MERGE PCMC WARDS (Safe Method)
# ---------------------------------------------------------
print("\n3. Checking for properties outside PMC (PCMC areas)...")
pcmc_path = 'L1_Geospatial/pcmc-electoral-wards.geojson'
if os.path.exists(pcmc_path):
    pcmc_wards = gpd.read_file(pcmc_path).to_crs("EPSG:4326")
    
    # Identify properties that missed PMC ward mapping
    missing_wards = gdf_props[gdf_props['name'].isna() | (gdf_props['name'] == 'NaN')].copy()
    
    if len(missing_wards) > 0:
        print(f"Mapping {len(missing_wards)} properties to PCMC Wards...")
        pcmc_mapped = gpd.sjoin_nearest(missing_wards, pcmc_wards[['name', 'geometry']], how="left")
        
        # Create a safe dictionary {index: pcmc_ward_name}
        # We drop NaNs and duplicates to ensure 1:1 mapping
        valid_mappings = pcmc_mapped.dropna(subset=['name_right']).drop_duplicates(subset=['index_right'])
        map_dict = valid_mappings.set_index(valid_mappings.index)['name_right'].to_dict()
        
        # Update the original dataframe using the dictionary
        df['name'] = df['name'].fillna(pd.Series(map_dict))
        
        # If any are still missing, fill with 'PCMC Unknown'
        df['name'] = df['name'].fillna('PCMC Unknown')
        print(f"Successfully mapped {len(map_dict)} properties to PCMC wards.")
else:
    print("PCMC GeoJSON file not found.")

# Save final dataset
output_path = 'L3_Market/PUNE_ABSOLUTE_FINAL.csv'
df.drop(columns=['geometry'], errors='ignore').to_csv(output_path, index=False)
print(f"\nSUCCESS! Saved {output_path}")
print(f"Total Columns: {len(df.columns)}")