import pandas as pd
import geopandas as gpd
import warnings

warnings.filterwarnings('ignore')

props = pd.read_csv('L3_Market/PUNE_ADVANCED_DATASET.csv')
gdf_props = gpd.GeoDataFrame(props, geometry=gpd.points_from_xy(props.longitude, props.latitude), crs="EPSG:4326")

print("Adding PMC Flood-Prone Zones...")
# Major flood hotspots in Pune (Lat, Lon)
flood_zones = [
    {"name": "Sinhagad Road (Mutha River)", "lat": 18.4680, "lon": 73.8280},
    {"name": "Deccan Gymkhana (Mutha River)", "lat": 18.5190, "lon": 73.8420},
    {"name": "Shivajinagar (Mula River)", "lat": 18.5321, "lon": 73.8496},
    {"name": "Aundh (Mula River)", "lat": 18.5590, "lon": 73.8070},
    {"name": "Kharadi (Mula-Mutha River)", "lat": 18.5510, "lon": 73.9530},
    {"name": "Wakad (Pavana River)", "lat": 18.5980, "lon": 73.7620},
    {"name": "Vishrantwadi", "lat": 18.5680, "lon": 73.8920},
    {"name": "Pashan (Ram Nadi)", "lat": 18.5380, "lon": 73.7880},
    {"name": "Katraj", "lat": 18.4520, "lon": 73.8560}
]
gdf_flood = gpd.GeoDataFrame(flood_zones, geometry=gpd.points_from_xy([f['lon'] for f in flood_zones], [f['lat'] for f in flood_zones]), crs="EPSG:4326")

flood_proj = gdf_flood.to_crs(epsg=32643)
props_proj = gdf_props.to_crs(epsg=32643)

joined = gpd.sjoin_nearest(props_proj, flood_proj[['name', 'geometry']], how="left", distance_col="dist_flood_zone_m")
gdf_props['dist_flood_zone_km'] = joined['dist_flood_zone_m'] / 1000
gdf_props['nearest_flood_zone'] = joined['name']

# Create a binary flag: Is it within 1 km of a flood zone?
gdf_props['is_high_flood_risk'] = (gdf_props['dist_flood_zone_km'] <= 1.0).astype(int)

gdf_props.drop(columns=['geometry']).to_csv('L3_Market/PUNE_ADVANCED_DATASET.csv', index=False)
print("SUCCESS! Added Flood Zone risk flag.")