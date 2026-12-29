import pandas as pd
import geopandas as gpd
import warnings

warnings.filterwarnings('ignore')

print("1. Loading dataset...")
props = pd.read_csv('L3_Market/PUNE_ADVANCED_DATASET.csv')
gdf_props = gpd.GeoDataFrame(props, geometry=gpd.points_from_xy(props.longitude, props.latitude), crs="EPSG:4326")

def get_distance(target_coords, col_name):
    # Changed the key to 'target_name' to avoid conflicting with the 'name' (Ward) column
    gdf_target = gpd.GeoDataFrame(target_coords, geometry=gpd.points_from_xy([t['lon'] for t in target_coords], [t['lat'] for t in target_coords]), crs="EPSG:4326")
    target_proj = gdf_target.to_crs(epsg=32643)
    props_proj = gdf_props.to_crs(epsg=32643)
    
    # Join using 'target_name'
    joined = gpd.sjoin_nearest(props_proj, target_proj[['target_name', 'geometry']], how="left", distance_col="dist")
    
    gdf_props[f'dist_{col_name}_km'] = joined['dist'] / 1000
    gdf_props[f'nearest_{col_name}'] = joined['target_name']

print("2. Adding Expressway & Ring Road Proximity...")
highways = [
    {"target_name": "Mumbai-Pune Expressway Entry", "lat": 18.6780, "lon": 73.7150},
    {"target_name": "Ring Road Interchange (Urse)", "lat": 18.7050, "lon": 73.6250},
    {"target_name": "Ring Road Interchange (Chakan)", "lat": 18.7550, "lon": 73.8550}
]
get_distance(highways, "highway")

print("3. Adding Commercial Hub (Mall) Proximity...")
malls = [
    {"target_name": "Phoenix Marketcity (Viman Nagar)", "lat": 18.5610, "lon": 73.9170},
    {"target_name": "Seasons Mall (Magarpatta)", "lat": 18.5130, "lon": 73.9270},
    {"target_name": "Pavillion Mall (Senapati Bapat Rd)", "lat": 18.5360, "lon": 73.8290},
    {"target_name": "Xion Mall (Hinjewadi)", "lat": 18.5980, "lon": 73.7180},
    {"target_name": "Kumar Pacific (Bhandarkar Rd)", "lat": 18.5130, "lon": 73.8360}
]
get_distance(malls, "mall")

print("4. Adding Mula-Mutha River Proximity...")
river_points = [
    {"target_name": "River Point 1", "lat": 18.5890, "lon": 73.8710}, 
    {"target_name": "River Point 2", "lat": 18.5510, "lon": 73.8530}, 
    {"target_name": "River Point 3", "lat": 18.5190, "lon": 73.8420}, 
    {"target_name": "River Point 4", "lat": 18.4680, "lon": 73.8280}, 
    {"target_name": "River Point 5", "lat": 18.5450, "lon": 73.9030}  
]
get_distance(river_points, "river")

# Save
gdf_props.drop(columns=['geometry']).to_csv('L3_Market/PUNE_ULTIMATE_FINAL.csv', index=False)
print("\nSUCCESS! Saved to L3_Market/PUNE_ULTIMATE_FINAL.csv")
print(gdf_props[['name_property', 'dist_highway_km', 'dist_mall_km', 'dist_river_km']].head())