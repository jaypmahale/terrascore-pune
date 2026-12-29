import pandas as pd
from geopy.geocoders import ArcGIS
from geopy.extra.rate_limiter import RateLimiter
import time

# 1. Load your Excel file
df = pd.read_excel('L3_Market/pune_real_estate_clean.xlsx')

# 2. Clean up truncated location names
def clean_location(loc):
    if pd.isna(loc): return "Pune, Maharashtra"
    loc = str(loc).replace('...', '').strip()
    if "Pimpri Chin" in loc: return "Pimpri Chinchwad, Pune, Maharashtra"
    if "Pimple Sa" in loc: return "Pimple Saudagar, Pune, Maharashtra"
    if "Sudarshan" in loc: return "Sudarshan Nagar, Pune, Maharashtra"
    return loc + ", Pune, Maharashtra"

df['clean_location'] = df['location'].apply(clean_location)

# 3. Geocode using ArcGIS (More reliable than OpenStreetMap)
print("Geocoding locations... Please wait. (Progress will print below)")
geolocator = ArcGIS(timeout=10)
# min_delay_seconds=0.5 prevents rate limiting, swallow_exceptions=True prevents crashes
geocode = RateLimiter(geolocator.geocode, min_delay_seconds=0.5, swallow_exceptions=True)

location_cache = {}

def get_coords(loc):
    if loc in location_cache:
        return location_cache[loc]
    try:
        location = geocode(loc)
        if location:
            location_cache[loc] = (location.latitude, location.longitude)
            return location_cache[loc]
    except Exception:
        pass
    return (None, None)

# 4. Loop through and geocode, printing progress
latitudes = []
longitudes = []
total = len(df)

for i, loc in enumerate(df['clean_location']):
    coords = get_coords(loc)
    latitudes.append(coords[0])
    longitudes.append(coords[1])
    if i % 10 == 0:
        print(f"Processed {i}/{total} rows...")

df['latitude'] = latitudes
df['longitude'] = longitudes

# 5. Extract Builder Name
def extract_builder(name):
    if pd.isna(name): return "Unknown"
    words = str(name).split()
    if len(words) >= 2:
        return f"{words[0]} {words[1]}"
    return words[0]

df['extracted_builder'] = df['name_property'].apply(extract_builder)

# 6. Save the cleaned dataset
df.to_csv('L3_Market/pune_properties_geocoded.csv', index=False)
print(f"\nDone! Successfully geocoded {df['latitude'].notna().sum()} out of {len(df)} properties.")
print(df[['name_property', 'clean_location', 'latitude', 'longitude', 'extracted_builder']].head())