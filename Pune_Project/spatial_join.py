import pandas as pd
import geopandas as gpd
import warnings
import os

warnings.filterwarnings('ignore')

print("Loading datasets...")
properties = pd.read_csv('L3_Market/pune_properties_geocoded.csv')
properties = properties.dropna(subset=['latitude', 'longitude'])
print(f"Loaded {len(properties)} properties with valid coordinates.")

wards_path = 'L1_Geospatial/pune.2017.wards.geojson'
print(f"Found Wards file at: {wards_path}")
wards = gpd.read_file(wards_path)
wards = wards.to_crs("EPSG:4326")

geometry = gpd.points_from_xy(properties.longitude, properties.latitude)
gdf_props = gpd.GeoDataFrame(properties, geometry=geometry, crs="EPSG:4326")

# First, let's try to map them exactly 'within' the wards
print("Mapping properties exactly within wards...")
joined_data = gpd.sjoin(gdf_props, wards, how="left", predicate="within")

# Find properties that missed the exact match (where ward name is NaN)
missing_wards = joined_data[joined_data['name'].isna()].copy()
matched_wards = joined_data[joined_data['name'].notna()].copy()
print(f"Exact matches: {len(matched_wards)} | Properties outside exact boundary: {len(missing_wards)}")

if len(missing_wards) > 0:
    print("Assigning nearest ward to properties outside the boundary...")
    # Drop the original geometry from missing_wards to avoid conflicts
    missing_wards = missing_wards.drop(columns=['geometry', 'index_right'], errors='ignore')
    
    # Re-create GeoDataFrame for the missing ones
    missing_geo = gpd.GeoDataFrame(
        missing_wards, 
        geometry=gpd.points_from_xy(missing_wards.longitude, missing_wards.latitude), 
        crs="EPSG:4326"
    )
    
    # Perform Nearest Join
    nearest_joined = gpd.sjoin_nearest(missing_geo, wards, how="left", distance_col="ward_distance_km")
    # Convert distance from degrees to approx km (1 degree ~ 111 km)
    nearest_joined['ward_distance_km'] = nearest_joined['ward_distance_km'] * 111
    
    # Combine them back together
    final_joined = pd.concat([matched_wards, nearest_joined], ignore_index=True)
else:
    final_joined = matched_wards
    final_joined['ward_distance_km'] = 0.0

# Clean up columns
if 'index_right' in final_joined.columns:
    final_joined = final_joined.drop(columns=['index_right'])

output_path = 'L3_Market/pune_properties_with_wards.csv'
final_joined.drop(columns=['geometry']).to_csv(output_path, index=False)

print(f"\nSuccess! All properties assigned to wards.")
print(f"Saved to: {output_path}")

print("\nPreview of joined data:")
# Print property name, location, and the ward name
cols_to_print = ['name_property', 'location', 'name', 'ward_distance_km']
print(final_joined[cols_to_print].head(10))