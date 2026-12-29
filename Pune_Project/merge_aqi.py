print("Script started...")

import pandas as pd
import geopandas as gpd
from geopy.geocoders import ArcGIS
from geopy.extra.rate_limiter import RateLimiter
import glob
import warnings

warnings.filterwarnings('ignore')

print("1. Loading all AQI station files...")
station_files = glob.glob('L2_Hazard/AirQuality/station_*.csv')
print(f"Found {len(station_files)} station files.")

if len(station_files) == 0:
    print("ERROR: Could not find any 'station_*.csv' files in L2_Hazard/AirQuality/")
    exit()

aqi_dfs = [pd.read_csv(f) for f in station_files]
aqi_data = pd.concat(aqi_dfs, ignore_index=True)

print("2. Calculating average AQI per station...")
station_averages = aqi_data.groupby('station_name').agg(
    avg_aqi=('aqi', 'mean'),
    avg_pm25=('pm25', 'mean'),
    avg_pm10=('pm10', 'mean')
).reset_index()

station_averages['clean_name'] = station_averages['station_name'].str.replace(', Pune - IITM', '').str.replace(', Pimpri Chinchwad - IITM', '')
station_averages['clean_name'] = station_averages['clean_name'] + ', Pune, Maharashtra'

print("3. Geocoding the AQI stations...")
geolocator = ArcGIS(timeout=10)
geocode = RateLimiter(geolocator.geocode, min_delay_seconds=1)

latitudes = []
longitudes = []
for loc in station_averages['clean_name']:
    location = geocode(loc)
    if location:
        latitudes.append(location.latitude)
        longitudes.append(location.longitude)
    else:
        latitudes.append(None)
        longitudes.append(None)

station_averages['latitude'] = latitudes
station_averages['longitude'] = longitudes
station_averages = station_averages.dropna(subset=['latitude', 'longitude'])

gdf_stations = gpd.GeoDataFrame(
    station_averages, 
    geometry=gpd.points_from_xy(station_averages.longitude, station_averages.latitude), 
    crs="EPSG:4326"
)

print("4. Loading your properties...")
props = pd.read_csv('L3_Market/pune_properties_with_wards.csv')
gdf_props = gpd.GeoDataFrame(
    props, 
    geometry=gpd.points_from_xy(props.longitude, props.latitude), 
    crs="EPSG:4326"
)

print("5. Mapping every property to its nearest AQI station...")
merged = gpd.sjoin_nearest(
    gdf_props, 
    gdf_stations[['station_name', 'avg_aqi', 'avg_pm25', 'avg_pm10', 'geometry']], 
    how="left", 
    distance_col="dist_to_station_deg"
)

merged['dist_to_station_km'] = merged['dist_to_station_deg'] * 111
merged = merged.drop(columns=['geometry', 'index_right', 'dist_to_station_deg'], errors='ignore')

output_path = 'L3_Market/pune_properties_with_aqi.csv'
merged.to_csv(output_path, index=False)

print(f"\nSUCCESS! Saved to {output_path}")
print("\nPreview of your new dataset with AQI features:")
cols_to_show = ['name_property', 'name', 'avg_aqi', 'avg_pm25', 'dist_to_station_km']
print(merged[cols_to_show].head(10))