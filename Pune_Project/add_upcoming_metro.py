import pandas as pd
import geopandas as gpd
import warnings

warnings.filterwarnings('ignore')

print("1. Loading dataset...")
props = pd.read_csv('L3_Market/PUNE_ADVANCED_DATASET.csv')
gdf_props = gpd.GeoDataFrame(props, geometry=gpd.points_from_xy(props.longitude, props.latitude), crs="EPSG:4326")

print("2. Adding Upcoming Metro Line 3 (Hinjewadi-Shivajinagar)...")
upcoming_metro = [
    {"station": "Hinjewadi Phase 1", "lat": 18.5913, "lon": 73.7389},
    {"station": "Hinjewadi Phase 2", "lat": 18.5980, "lon": 73.7280},
    {"station": "Hinjewadi Phase 3", "lat": 18.6010, "lon": 73.6880},
    {"station": "Wakad", "lat": 18.5980, "lon": 73.7620},
    {"station": "Balewadi", "lat": 18.5740, "lon": 73.7680},
    {"station": "Baner", "lat": 18.5590, "lon": 73.7890},
    {"station": "Chatushrungi", "lat": 18.5420, "lon": 73.8250},
    {"station": "Shivajinagar", "lat": 18.5321, "lon": 73.8496}
]
gdf_metro3 = gpd.GeoDataFrame(upcoming_metro, geometry=gpd.points_from_xy([m['lon'] for m in upcoming_metro], [m['lat'] for m in upcoming_metro]), crs="EPSG:4326")

# Project to metric CRS
m3_proj = gdf_metro3.to_crs(epsg=32643)
props_proj = gdf_props.to_crs(epsg=32643)

# Find nearest upcoming metro
joined = gpd.sjoin_nearest(props_proj, m3_proj[['station', 'geometry']], how="left", distance_col="dist_upcoming_metro_m")
gdf_props['dist_upcoming_metro_km'] = joined['dist_upcoming_metro_m'] / 1000
gdf_props['nearest_upcoming_metro'] = joined['station']

gdf_props.drop(columns=['geometry']).to_csv('L3_Market/PUNE_ADVANCED_DATASET.csv', index=False)
print("SUCCESS! Added Upcoming Metro distances.")