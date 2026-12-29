import pandas as pd
import geopandas as gpd
import numpy as np
import warnings

warnings.filterwarnings('ignore')

print("1. Loading dataset (PUNE_ADVANCED_DATASET.csv)...")
props = pd.read_csv('L3_Market/PUNE_ADVANCED_DATASET.csv')
gdf_props = gpd.GeoDataFrame(props, geometry=gpd.points_from_xy(props.longitude, props.latitude), crs="EPSG:4326")

# --- STEP 1: SPATIAL FEATURES (Expressway, Malls, River) ---
print("2. Adding Expressway, Malls, and River Proximity...")

def get_distance(target_coords, col_name):
    gdf_target = gpd.GeoDataFrame(target_coords, geometry=gpd.points_from_xy([t['lon'] for t in target_coords], [t['lat'] for t in target_coords]), crs="EPSG:4326")
    target_proj = gdf_target.to_crs(epsg=32643)
    props_proj = gdf_props.to_crs(epsg=32643)
    joined = gpd.sjoin_nearest(props_proj, target_proj[['target_name', 'geometry']], how="left", distance_col="dist")
    gdf_props[f'dist_{col_name}_km'] = joined['dist'] / 1000

highways = [
    {"target_name": "Expressway", "lat": 18.6780, "lon": 73.7150},
    {"target_name": "Ring Road Urse", "lat": 18.7050, "lon": 73.6250},
    {"target_name": "Ring Road Chakan", "lat": 18.7550, "lon": 73.8550}
]
get_distance(highways, "highway")

malls = [
    {"target_name": "Phoenix", "lat": 18.5610, "lon": 73.9170},
    {"target_name": "Seasons", "lat": 18.5130, "lon": 73.9270},
    {"target_name": "Pavillion", "lat": 18.5360, "lon": 73.8290},
    {"target_name": "Xion", "lat": 18.5980, "lon": 73.7180}
]
get_distance(malls, "mall")

river_points = [
    {"target_name": "River_Dapodi", "lat": 18.5890, "lon": 73.8710}, 
    {"target_name": "River_Sangam", "lat": 18.5510, "lon": 73.8530}, 
    {"target_name": "River_Deccan", "lat": 18.5190, "lon": 73.8420}, 
    {"target_name": "River_Sinhagad", "lat": 18.4680, "lon": 73.8280}, 
    {"target_name": "River_Kalyani", "lat": 18.5450, "lon": 73.9030}  
]
get_distance(river_points, "river")


# --- STEP 2: THE WATER SCARCITY USP ENGINE ---
print("3. Engineering the Water Scarcity USP...")
# Fill missing values to avoid math errors
gdf_props['avg_level_change_m'] = gdf_props['avg_level_change_m'].fillna(0)
gdf_props['avg_water_level_m'] = gdf_props['avg_water_level_m'].fillna(gdf_props['avg_water_level_m'].median())
gdf_props['max_daily_rain_mm'] = gdf_props['max_daily_rain_mm'].fillna(gdf_props['max_daily_rain_mm'].median())

# Normalize the features (0 to 1 scale)
depth_score = (gdf_props['avg_water_level_m'] - gdf_props['avg_water_level_m'].min()) / (gdf_props['avg_water_level_m'].max() - gdf_props['avg_water_level_m'].min())
depletion_score = (gdf_props['avg_level_change_m'] - gdf_props['avg_level_change_m'].min()) / (gdf_props['avg_level_change_m'].max() - gdf_props['avg_level_change_m'].min())

# Water Scarcity Index: High depth + High depletion = High Scarcity (Scale 0-100)
gdf_props['water_scarcity_index'] = ((depth_score * 0.4) + (depletion_score * 0.6)) * 100

# Water Crisis Flag: If water table dropped > 2 meters OR depth > 15 meters
gdf_props['is_water_crisis_zone'] = ((gdf_props['avg_level_change_m'] > 2.0) | (gdf_props['avg_water_level_m'] > 15.0)).astype(int)


# --- STEP 3: BEHAVIORAL (BUILDER TIER) ---
print("4. Adding Builder Brand Tier...")
def get_builder_tier(name):
    name = str(name).lower()
    tier1 = ['godrej', 'kolte', 'lodha', 'purvankara', 'amanora', 'rohan', 'kumar', 'gera', 'paranjape', 'kohinoor']
    if any(t in name for t in tier1):
        return 1 # Premium
    elif len(name.split()) > 1:
        return 2 # Mid-tier
    return 3 # Local/Unknown

gdf_props['builder_tier'] = gdf_props['name_property'].apply(get_builder_tier)


# --- STEP 4: SAVE THE FINAL DATASET ---
output_path = 'L3_Market/PUNE_FINAL_MASTERPIECE.csv'
gdf_props.drop(columns=['geometry']).to_csv(output_path, index=False)

print(f"\nSUCCESS! Saved to {output_path}")
print(f"Total Columns: {len(gdf_props.columns)}")
print("\nPreview of the Water Scarcity USP and New Features:")
cols_to_show = ['name_property', 'dist_highway_km', 'dist_mall_km', 'dist_river_km', 'water_scarcity_index', 'is_water_crisis_zone', 'builder_tier']
print(gdf_props[cols_to_show].head(10).to_string())