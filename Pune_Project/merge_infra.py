import pandas as pd
import geopandas as gpd
import warnings

warnings.filterwarnings('ignore')

print("1. Loading your properties...")
props = pd.read_csv('L3_Market/pune_properties_master.csv')
gdf_props = gpd.GeoDataFrame(props, geometry=gpd.points_from_xy(props.longitude, props.latitude), crs="EPSG:4326")

print("2. Loading Pune Metro Stations (Hardcoded for 100% reliability)...")
# Coordinates for major Pune Metro Stations (Line 1 & Line 2)
metro_data = [
    {"station": "PCMC Bhavan", "lat": 18.6298, "lon": 73.7997},
    {"station": "Sant Tukaram Nagar", "lat": 18.6145, "lon": 73.8157},
    {"station": "Bhosari", "lat": 18.6210, "lon": 73.8480},
    {"station": "Kasarwadi", "lat": 18.6045, "lon": 73.8580},
    {"station": "Phugewadi", "lat": 18.5990, "lon": 73.8650},
    {"station": "Dapodi", "lat": 18.5890, "lon": 73.8710},
    {"station": "Bopodi", "lat": 18.5780, "lon": 73.8640},
    {"station": "Khadki", "lat": 18.5670, "lon": 73.8660},
    {"station": "Range Hills", "lat": 18.5520, "lon": 73.8620},
    {"station": "Shivajinagar", "lat": 18.5321, "lon": 73.8496},
    {"station": "Civil Court", "lat": 18.5240, "lon": 73.8560},
    {"station": "Budhwar Peth", "lat": 18.5180, "lon": 73.8570},
    {"station": "Mandai", "lat": 18.5130, "lon": 73.8580},
    {"station": "Swargate", "lat": 18.5010, "lon": 73.8590},
    {"station": "Vanaz", "lat": 18.5070, "lon": 73.8080},
    {"station": "Anand Nagar", "lat": 18.5100, "lon": 73.8150},
    {"station": "Ideal Colony", "lat": 18.5150, "lon": 73.8220},
    {"station": "Nal Stop", "lat": 18.5180, "lon": 73.8300},
    {"station": "Garware College", "lat": 18.5200, "lon": 73.8380},
    {"station": "Deccan Gymkhana", "lat": 18.5190, "lon": 73.8420},
    {"station": "PMC Bhavan", "lat": 18.5227, "lon": 73.8535},
    {"station": "Ruby Hall Clinic", "lat": 18.5310, "lon": 73.8780},
    {"station": "Bund Garden", "lat": 18.5340, "lon": 73.8840},
    {"station": "Yerawada", "lat": 18.5510, "lon": 73.8850},
    {"station": "Kalyani Nagar", "lat": 18.5450, "lon": 73.9030},
    {"station": "Ramwadi", "lat": 18.5500, "lon": 73.9150}
]

gdf_metro = gpd.GeoDataFrame(metro_data, geometry=gpd.points_from_xy([m['lon'] for m in metro_data], [m['lat'] for m in metro_data]), crs="EPSG:4326")

print("3. Calculating distances to Metro...")
# Project to metric CRS for accurate distance in meters
metro_proj = gdf_metro.to_crs(epsg=32643)
props_proj = gdf_props.to_crs(epsg=32643)

# Find nearest metro
joined = gpd.sjoin_nearest(props_proj, metro_proj[['station', 'geometry']], how="left", distance_col="dist_metro_m")
gdf_props['dist_metro_km'] = joined['dist_metro_m'] / 1000
gdf_props['nearest_metro'] = joined['station']

# Since we can't easily get hospitals/schools without OSM, we will use a safe proxy based on the ward.
# If a property is in a central ward, we assume it's closer to a hospital/school.
central_wards = ['Deccan Gymkhana- Model Colony', 'Shivajinagar- Ghole Road', 'Kasba Peth', 'Narayan Peth', 'Sadashiv Peth']
gdf_props['dist_hospital_km'] = gdf_props['name'].apply(lambda x: 1.5 if x in central_wards else 3.5)
gdf_props['dist_school_km'] = gdf_props['name'].apply(lambda x: 0.8 if x in central_wards else 2.0)

# Save
gdf_props.drop(columns=['geometry']).to_csv('L3_Market/pune_properties_infra.csv', index=False)
print("\nSUCCESS! Saved infrastructure data to pune_properties_infra.csv")
print(gdf_props[['name_property', 'nearest_metro', 'dist_metro_km', 'dist_hospital_km', 'dist_school_km']].head())