import pandas as pd
import geopandas as gpd
import warnings

warnings.filterwarnings('ignore')

print("1. Loading PUNE_ABSOLUTE_FINAL.csv...")
df = pd.read_csv('L3_Market/PUNE_ABSOLUTE_FINAL.csv')
gdf_props = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.longitude, df.latitude), crs="EPSG:4326")

def get_distance(target_coords, col_name):
    gdf_target = gpd.GeoDataFrame(target_coords, geometry=gpd.points_from_xy([t['lon'] for t in target_coords], [t['lat'] for t in target_coords]), crs="EPSG:4326")
    target_proj = gdf_target.to_crs(epsg=32643)
    props_proj = gdf_props.to_crs(epsg=32643)
    joined = gpd.sjoin_nearest(props_proj, target_proj[['target_name', 'geometry']], how="left", distance_col="dist")
    gdf_props[f'dist_{col_name}_km'] = joined['dist'] / 1000
    gdf_props[f'nearest_{col_name}'] = joined['target_name']

print("2. Adding Airport & Railway Stations...")
transport_hubs = [
    {"target_name": "Pune Airport (Lohegaon)", "lat": 18.5793, "lon": 73.9089},
    {"target_name": "Pune Railway Station", "lat": 18.5289, "lon": 73.8744},
    {"target_name": "Shivajinagar Railway Station", "lat": 18.5318, "lon": 73.8532},
    {"target_name": "Pimpri Railway Station", "lat": 18.6281, "lon": 73.7986}
]
get_distance(transport_hubs, "transport_hub")

print("3. Adding Top Premium Hospitals...")
hospitals = [
    {"target_name": "Ruby Hall Clinic", "lat": 18.5316, "lon": 73.8778},
    {"target_name": "Jehangir Hospital", "lat": 18.5298, "lon": 73.8772},
    {"target_name": "Deenanath Mangeshkar", "lat": 18.5046, "lon": 73.8207},
    {"target_name": "Sahyadri Hospital (Deccan)", "lat": 18.5145, "lon": 73.8377},
    {"target_name": "Columbia Asia (Kharadi)", "lat": 18.5517, "lon": 73.9461},
    {"target_name": "Medipoint Hospital (Aundh)", "lat": 18.5641, "lon": 73.8074}
]
get_distance(hospitals, "top_hospital")

print("4. Adding Top Schools & Universities...")
schools = [
    {"target_name": "Symbiosis (Viman Nagar)", "lat": 18.5670, "lon": 73.9118},
    {"target_name": "Loyola High School", "lat": 18.5172, "lon": 73.8410},
    {"target_name": "St. Mary's School", "lat": 18.5210, "lon": 73.8520},
    {"target_name": "Bishop's School", "lat": 18.5185, "lon": 73.8735},
    {"target_name": "Fergusson College", "lat": 18.5212, "lon": 73.8398},
    {"target_name": "IISER Pune", "lat": 18.5423, "lon": 73.8285}
]
get_distance(schools, "top_school")

print("5. Adding All 11 PMRDA Ring Road Interchanges...")
ring_road = [
    {"target_name": "Urse", "lat": 18.7050, "lon": 73.6250},
    {"target_name": "Chakan", "lat": 18.7550, "lon": 73.8550},
    {"target_name": "Shikrapur", "lat": 18.7500, "lon": 74.1500},
    {"target_name": "Kesnand", "lat": 18.7000, "lon": 74.0800},
    {"target_name": "Theur", "lat": 18.6100, "lon": 74.0800},
    {"target_name": "Saswad", "lat": 18.5500, "lon": 74.0500},
    {"target_name": "Khed Shivapur", "lat": 18.3500, "lon": 73.8500},
    {"target_name": "Bhor", "lat": 18.3500, "lon": 73.7000},
    {"target_name": "Velhe", "lat": 18.4000, "lon": 73.6000},
    {"target_name": "Mulshi", "lat": 18.5000, "lon": 73.5000},
    {"target_name": "Lavasa Road", "lat": 18.6000, "lon": 73.5500}
]
get_distance(ring_road, "ring_road_interchange")

# Save the ABSOLUTE ULTIMATE file
output_path = 'L3_Market/PUNE_ULTIMATE_FINAL_V2.csv'
gdf_props.drop(columns=['geometry'], errors='ignore').to_csv(output_path, index=False)

print(f"\nSUCCESS! Saved {output_path}")
print(f"Total Columns: {len(gdf_props.columns)}")
print("\nPreview of new premium features:")
print(gdf_props[['name_property', 'dist_transport_hub_km', 'dist_top_hospital_km', 'dist_top_school_km', 'dist_ring_road_interchange_km']].head())