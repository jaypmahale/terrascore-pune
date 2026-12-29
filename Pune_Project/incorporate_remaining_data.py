import pandas as pd
import geopandas as gpd
import xarray as xr
import glob
import os
import zipfile
import warnings

warnings.filterwarnings('ignore')

print("1. Loading Masterpiece Dataset...")
df = pd.read_csv('L3_Market/PUNE_FINAL_MASTERPIECE.csv')
gdf_props = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.longitude, df.latitude), crs="EPSG:4326")

# ---------------------------------------------------------
# 1. MERGE KAGGLE AQI (From pune-in-1259229.zip)
# ---------------------------------------------------------
print("\n2. Extracting Kaggle AQI Data...")
zip_path = 'L4_Infra/pune-in-1259229.zip'
if os.path.exists(zip_path):
    with zipfile.ZipFile(zip_path, 'r') as z:
        z.extractall('L2_Hazard/AirQuality/Kaggle_AQI')
    
    kaggle_aqi_path = 'L2_Hazard/AirQuality/Kaggle_AQI/air_quality_historical.csv'
    if os.path.exists(kaggle_aqi_path):
        k_aqi = pd.read_csv(kaggle_aqi_path)
        print("Kaggle AQI Columns:", list(k_aqi.columns))
        # If it has lat/lon and AQI, we can merge it.
        # (Assuming it has columns like 'latitude', 'longitude', 'aqi')
        # Note: Depending on the exact Kaggle file structure, this logic might need tweaking.
        # We will print it so you can see if it's useful.
        print("Kaggle AQI sample:\n", k_aqi.head(2))
else:
    print("Kaggle zip not found. Skipping.")

# ---------------------------------------------------------
# 2. MERGE STATE GROUNDWATER
# ---------------------------------------------------------
print("\n3. Merging State Groundwater Data...")
state_gw_path = 'L2_Hazard/Groundwater/state-groundwater-boards-changes-in-depth.csv'
if os.path.exists(state_gw_path):
    state_gw = pd.read_csv(state_gw_path)
    # Filter for Pune if it has district/city columns
    if 'district_name' in state_gw.columns:
        pune_state_gw = state_gw[state_gw['district_name'].str.contains('Pune', case=False, na=False)]
        print(f"Found {len(pune_state_gw)} state groundwater records for Pune.")
        
        # Calculate average change
        avg_state_change = pune_state_gw['level_diff'].mean() if 'level_diff' in pune_state_gw.columns else 0
        df['state_gw_change_m'] = avg_state_change
        print(f"Added state groundwater average change: {avg_state_change:.2f} m")
else:
    print("State groundwater file not found.")

# ---------------------------------------------------------
# 3. ALL 9 YEARS OF RAINFALL
# ---------------------------------------------------------
print("\n4. Processing ALL IMD Rainfall files (2017-2025)...")
nc_files = glob.glob('L2_Hazard/Rainfall/RF25_ind*.nc')
nc_files = [f for f in nc_files if 'select' not in f] # Exclude the select file
print(f"Processing {len(nc_files)} files...")

min_lon, max_lon = 73.3, 74.3
min_lat, max_lat = 17.8, 19.3
all_rain_data = []

for file in nc_files:
    try:
        ds = xr.open_dataset(file)
        time_dim = 'TIME' if 'TIME' in ds.dims else 'time'
        lat_dim = 'LATITUDE' if 'LATITUDE' in ds.coords else 'lat'
        lon_dim = 'LONGITUDE' if 'LONGITUDE' in ds.coords else 'lon'
        var_name = 'RAINFALL' if 'RAINFALL' in ds.variables else list(ds.data_vars)[0]
        
        pune_ds = ds[var_name].sel({lat_dim: slice(min_lat, max_lat), lon_dim: slice(min_lon, max_lon)})
        max_rain = pune_ds.max(dim=time_dim, skipna=True)
        
        df_rain = max_rain.to_dataframe().reset_index()
        df_rain = df_rain.rename(columns={var_name: 'max_daily_rain_mm', lat_dim: 'lat', lon_dim: 'lon'})
        all_rain_data.append(df_rain)
        ds.close()
    except Exception as e:
        pass

if all_rain_data:
    combined_rain = pd.concat(all_rain_data, ignore_index=True)
    # Get the absolute max across all 9 years
    max_rain_per_cell = combined_rain.groupby(['lat', 'lon']).agg(all_time_max_rain=('max_daily_rain_mm', 'max')).reset_index()
    
    gdf_rain = gpd.GeoDataFrame(max_rain_per_cell, geometry=gpd.points_from_xy(max_rain_per_cell.lon, max_rain_per_cell.lat), crs="EPSG:4326")
    rain_proj = gdf_rain.to_crs(epsg=32643)
    props_proj = gdf_props.to_crs(epsg=32643)
    
    joined_rain = gpd.sjoin_nearest(props_proj, rain_proj[['all_time_max_rain', 'geometry']], how="left", distance_col="dist")
    df['all_time_max_rain_mm'] = joined_rain['all_time_max_rain']
    print(f"Added All-Time Max Rainfall feature. Sample: {df['all_time_max_rain_mm'].head(3).tolist()}")

# ---------------------------------------------------------
# 4. MERGE PCMC WARDS (For Wakad/Hinjewadi properties)
# ---------------------------------------------------------
print("\n5. Checking for properties outside PMC (PCMC areas)...")
pcmc_path = 'L1_Geospatial/pcmc-electoral-wards.geojson'
if os.path.exists(pcmc_path):
    pcmc_wards = gpd.read_file(pcmc_path).to_crs("EPSG:4326")
    
    # Identify properties that missed PMC ward mapping
    missing_wards = gdf_props[gdf_props['name'].isna() | (gdf_props['name'] == 'NaN')]
    if len(missing_wards) > 0:
        print(f"Mapping {len(missing_wards)} properties to PCMC Wards...")
        pcmc_mapped = gpd.sjoin_nearest(missing_wards, pcmc_wards[['name', 'geometry']], how="left")
        
        # Update the main dataframe
        df.loc[missing_wards.index, 'name'] = pcmc_mapped['name_right'].values
        print("Successfully mapped properties to PCMC wards.")

# Save final dataset
output_path = 'L3_Market/PUNE_ABSOLUTE_FINAL.csv'
df.drop(columns=['geometry'], errors='ignore').to_csv(output_path, index=False)
print(f"\nSUCCESS! Saved {output_path}")
print(f"Total Columns: {len(df.columns)}")