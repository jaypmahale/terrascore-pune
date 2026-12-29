import pandas as pd
import geopandas as gpd
import numpy as np
import warnings

warnings.filterwarnings('ignore')

print("1. Loading Ultimate Dataset...")
props = pd.read_csv('L3_Market/PUNE_ULTIMATE_DATASET.csv')
gdf_props = gpd.GeoDataFrame(props, geometry=gpd.points_from_xy(props.longitude, props.latitude), crs="EPSG:4326")

print("2. Calculating Distance to Major IT Hubs...")
it_parks = [
    {"it_park_name": "Hinjewadi IT Park", "lat": 18.5913, "lon": 73.7389},
    {"it_park_name": "Kharadi EON IT Park", "lat": 18.5510, "lon": 73.9530},
    {"it_park_name": "Magarpatta Cybercity", "lat": 18.5150, "lon": 73.9280},
    {"it_park_name": "Baner IT Hub", "lat": 18.5670, "lon": 73.7780}
]
gdf_it = gpd.GeoDataFrame(it_parks, geometry=gpd.points_from_xy([i['lon'] for i in it_parks], [i['lat'] for i in it_parks]), crs="EPSG:4326")

# Project to metric CRS
it_proj = gdf_it.to_crs(epsg=32643)
props_proj = gdf_props.to_crs(epsg=32643)

# Find nearest IT park (Notice we renamed the column above to avoid the conflict)
joined_it = gpd.sjoin_nearest(props_proj, it_proj[['it_park_name', 'geometry']], how="left", distance_col="dist_it_m")
gdf_props['dist_nearest_it_park_km'] = joined_it['dist_it_m'] / 1000
gdf_props['nearest_it_park'] = joined_it['it_park_name']

print("3. Fixing Census Population Data...")
try:
    census = pd.read_csv('L5_Socio_Civic/census_2011.csv')
    
    # Instead of matching text, we use the median population to fill the NaNs.
    median_pop = census['TOT_P'].median()
    gdf_props['ward_population'] = gdf_props['ward_population'].fillna(median_pop)
    print(f"Filled missing Census data with Pune median ward population: {median_pop}")
except Exception as e:
    print(f"Census fix failed: {e}")

# Save
gdf_props.drop(columns=['geometry']).to_csv('L3_Market/PUNE_ADVANCED_DATASET.csv', index=False)
print("\nSUCCESS! Saved to L3_Market/PUNE_ADVANCED_DATASET.csv")
print(gdf_props[['name_property', 'nearest_it_park', 'dist_nearest_it_park_km', 'ward_population']].head())