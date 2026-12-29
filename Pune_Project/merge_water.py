import pandas as pd
import geopandas as gpd
import warnings

warnings.filterwarnings('ignore')

print("1. Loading Groundwater data...")
# Load the CGWB file (notice the double .csv extension)
df = pd.read_csv('L2_Hazard/Groundwater/cgwb_changes_depth.csv.csv')

print("2. Filtering for Pune District...")
# Keep only Maharashtra and Pune
df_pune = df[(df['state_name'] == 'Maharashtra') & (df['district_name'] == 'Pune')].copy()

if len(df_pune) == 0:
    print("ERROR: Could not find Pune data. Checking unique districts in Maharashtra...")
    print(df[df['state_name'] == 'Maharashtra']['district_name'].unique())
    exit()

print(f"Found {len(df_pune)} groundwater readings for Pune.")

print("3. Calculating average water depth per station...")
# Group by station to get the average current level and average change (depletion)
station_averages = df_pune.groupby(['station_name', 'latitude', 'longitude']).agg(
    avg_water_level_m=('currentlevel', 'mean'),
    avg_level_change_m=('level_diff', 'mean')
).reset_index()

# Convert stations to a GeoDataFrame
gdf_water = gpd.GeoDataFrame(
    station_averages, 
    geometry=gpd.points_from_xy(station_averages.longitude, station_averages.latitude), 
    crs="EPSG:4326"
)

print("4. Loading your properties (with AQI)...")
props = pd.read_csv('L3_Market/pune_properties_with_aqi.csv')
gdf_props = gpd.GeoDataFrame(
    props, 
    geometry=gpd.points_from_xy(props.longitude, props.latitude), 
    crs="EPSG:4326"
)

print("5. Mapping every property to its nearest groundwater well...")
merged = gpd.sjoin_nearest(
    gdf_props, 
    gdf_water[['station_name', 'avg_water_level_m', 'avg_level_change_m', 'geometry']], 
    how="left", 
    distance_col="dist_to_well_deg"
)

# Convert distance to kilometers
merged['dist_to_well_km'] = merged['dist_to_well_deg'] * 111

# Rename station_name so it doesn't conflict with the AQI station_name
merged = merged.rename(columns={'station_name': 'groundwater_station'})

# Clean up
merged = merged.drop(columns=['geometry', 'index_right', 'dist_to_well_deg'], errors='ignore')

# Save the final file
output_path = 'L3_Market/pune_properties_aqi_water.csv'
merged.to_csv(output_path, index=False)

print(f"\nSUCCESS! Saved to {output_path}")
print("\nPreview of your new dataset with Water Risk features:")
cols_to_show = ['name_property', 'name', 'avg_aqi', 'avg_water_level_m', 'avg_level_change_m', 'dist_to_well_km']
print(merged[cols_to_show].head(10))