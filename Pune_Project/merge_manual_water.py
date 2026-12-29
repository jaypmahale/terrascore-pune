import pandas as pd
import geopandas as gpd
import warnings

warnings.filterwarnings('ignore')

print("1. Loading Manual Groundwater Data...")
# Load the file and suppress the mixed-type warning
manual_water = pd.read_csv('L2_Hazard/Groundwater/groundwater-level-collected-manually.csv', low_memory=False)

print("2. Filtering for Pune region (Bounding Box)...")
# Pune bounding box
min_lon, max_lon = 73.3, 74.3
min_lat, max_lat = 17.8, 19.3

# Filter by coordinates
pune_manual = manual_water[
    (manual_water['latitude'] >= min_lat) & 
    (manual_water['latitude'] <= max_lat) & 
    (manual_water['longitude'] >= min_lon) & 
    (manual_water['longitude'] <= max_lon)
].copy()

print(f"Found {len(pune_manual)} manual groundwater readings in Pune.")

print("3. Calculating average manual water level per station...")
# Ensure data_value is numeric
pune_manual['data_value'] = pd.to_numeric(pune_manual['data_value'], errors='coerce')
pune_manual = pune_manual.dropna(subset=['data_value'])

# Group by station
manual_stations = pune_manual.groupby(['station_name', 'latitude', 'longitude']).agg(
    manual_avg_water_level_m=('data_value', 'mean')
).reset_index()

gdf_manual = gpd.GeoDataFrame(
    manual_stations, 
    geometry=gpd.points_from_xy(manual_stations.longitude, manual_stations.latitude), 
    crs="EPSG:4326"
)

print("4. Loading your Masterpiece Dataset...")
props = pd.read_csv('L3_Market/PUNE_FINAL_MASTERPIECE.csv')
gdf_props = gpd.GeoDataFrame(
    props, 
    geometry=gpd.points_from_xy(props.longitude, props.latitude), 
    crs="EPSG:4326"
)

print("5. Mapping properties to nearest manual groundwater well...")
merged = gpd.sjoin_nearest(
    gdf_props, 
    gdf_manual[['station_name', 'manual_avg_water_level_m', 'geometry']], 
    how="left", 
    distance_col="dist_to_manual_well_deg"
)

# Fill missing values with the median
merged['manual_avg_water_level_m'] = merged['manual_avg_water_level_m'].fillna(merged['manual_avg_water_level_m'].median())

# Save the updated dataset
merged.drop(columns=['geometry', 'index_right', 'dist_to_manual_well_deg'], errors='ignore').to_csv('L3_Market/PUNE_ULTIMATE_FINAL.csv', index=False)

print("\nSUCCESS! Merged Manual Groundwater data.")
print(merged[['name_property', 'avg_water_level_m', 'manual_avg_water_level_m']].head())