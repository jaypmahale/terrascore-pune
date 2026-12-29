import pandas as pd
import geopandas as gpd
import xarray as xr
import glob
import os
import warnings

warnings.filterwarnings('ignore')

print("1. Loading your properties...")
props = pd.read_csv('L3_Market/pune_properties_aqi_water.csv')
gdf_props = gpd.GeoDataFrame(
    props, 
    geometry=gpd.points_from_xy(props.longitude, props.latitude), 
    crs="EPSG:4326"
)

print("2. Finding NetCDF Rainfall files...")
nc_files = glob.glob('L2_Hazard/Rainfall/RF25_ind*.nc')
nc_files.sort(reverse=True)
nc_files = nc_files[:3] # Use the 3 most recent years to save RAM

# Fixed the backslash error here by extracting the name first
file_names = [os.path.basename(f) for f in nc_files]
print(f"Processing {len(nc_files)} files: {file_names}")

# Pune Bounding Box (Approx)
min_lon, max_lon = 73.3, 74.3
min_lat, max_lat = 17.8, 19.3

print("3. Extracting Extreme Rainfall events for Pune...")
pune_grid_data = []

for file in nc_files:
    try:
        ds = xr.open_dataset(file)
        
        # IMD files sometimes use different dimension names (e.g., TIME vs time)
        time_dim = 'TIME' if 'TIME' in ds.dims else 'time'
        lat_dim = 'LATITUDE' if 'LATITUDE' in ds.coords else 'lat'
        lon_dim = 'LONGITUDE' if 'LONGITUDE' in ds.coords else 'lon'
        
        var_name = 'RAINFALL' if 'RAINFALL' in ds.variables else list(ds.data_vars)[0]
        
        # Slice for Pune
        pune_ds = ds[var_name].sel({lat_dim: slice(min_lat, max_lat), lon_dim: slice(min_lon, max_lon)})
        
        # Calculate the MAXIMUM single-day rainfall for each grid cell
        max_rain = pune_ds.max(dim=time_dim, skipna=True)
        
        # Convert to a dataframe
        df_rain = max_rain.to_dataframe().reset_index()
        
        # Standardize column names so GeoPandas can use them
        df_rain = df_rain.rename(columns={var_name: 'max_daily_rain_mm', lat_dim: 'lat', lon_dim: 'lon'})
        
        pune_grid_data.append(df_rain)
        ds.close()
    except Exception as e:
        print(f"Skipping {file}: {e}")

if not pune_grid_data:
    print("ERROR: Could not process the .nc files.")
    exit()

all_rain = pd.concat(pune_grid_data, ignore_index=True)

# Get the absolute maximum rainfall for each coordinate across the 3 years
all_rain = all_rain.groupby(['lat', 'lon']).agg(max_daily_rain_mm=('max_daily_rain_mm', 'max')).reset_index()

print("4. Creating a GeoDataFrame of rainfall grid cells...")
gdf_rain = gpd.GeoDataFrame(
    all_rain, 
    geometry=gpd.points_from_xy(all_rain.lon, all_rain.lat), 
    crs="EPSG:4326"
)

print("5. Mapping every property to its nearest rainfall grid...")
merged = gpd.sjoin_nearest(
    gdf_props, 
    gdf_rain[['max_daily_rain_mm', 'geometry']], 
    how="left", 
    distance_col="dist_to_grid_deg"
)

merged['dist_to_grid_km'] = merged['dist_to_grid_deg'] * 111
merged = merged.drop(columns=['geometry', 'index_right', 'dist_to_grid_deg'], errors='ignore')

# Save final file
output_path = 'L3_Market/pune_properties_master.csv'
merged.to_csv(output_path, index=False)

print(f"\nSUCCESS! Master dataset saved to {output_path}")
print("\nPreview of Rainfall features:")
cols_to_show = ['name_property', 'name', 'avg_aqi', 'avg_water_level_m', 'max_daily_rain_mm']
print(merged[cols_to_show].head(10))