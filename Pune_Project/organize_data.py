import os
import shutil
import urllib.request

# 1. Create the folder structure
folders = [
    "L1_Geospatial",
    "L2_Hazard/Rainfall",
    "L2_Hazard/Groundwater",
    "L2_Hazard/AirQuality",
    "L2_Hazard/Flood_Rivers",
    "L3_Market",
    "L4_Infra",
    "L5_Socio_Civic"
]

for folder in folders:
    os.makedirs(folder, exist_ok=True)
print("Folder structure created successfully.")

# 2. Download the missing Ward GeoJSON directly from DataMeet
print("Downloading Pune 2017 Ward Boundaries from GitHub...")
ward_url = "https://raw.githubusercontent.com/datameet/Pune_wards/master/pune.2017.wards.geojson"
ward_path = "L1_Geospatial/pune.2017.wards.geojson"

try:
    urllib.request.urlretrieve(ward_url, ward_path)
    print("Successfully downloaded ward boundaries!")
except Exception as e:
    print(f"Could not download ward file automatically: {e}")

# 3. Scan the Downloads folder and sort files
downloads_dir = os.path.expanduser("~\\Downloads")
print(f"\nScanning Downloads folder: {downloads_dir}")

file_mapping = {
    "L1_Geospatial": [".geojson"],
    "L2_Hazard/Rainfall": [".nc"],
    "L2_Hazard/Groundwater": ["cgwb", "groundwater", "state-groundwater"],
    "L2_Hazard/AirQuality": ["station_", "air_quality", "city_info", "data_dictionary"],
    "L2_Hazard/Flood_Rivers": ["mula", "mutha", "river"],
    "L3_Market": ["real_estate", "pune_data", "pune update", "maharera_pune"],
    "L4_Infra": ["pune-in-"]
}

moved_count = 0
for filename in os.listdir(downloads_dir):
    source_path = os.path.join(downloads_dir, filename)
    
    # Skip directories
    if not os.path.isfile(source_path):
        continue
        
    file_lower = filename.lower()
    
    # Determine destination folder
    for dest_folder, keywords in file_mapping.items():
        if any(keyword in file_lower for keyword in keywords) or file_lower.endswith(tuple(keywords)):
            dest_path = os.path.join(dest_folder, filename)
            
            # If the file is already in the project, skip it
            if os.path.exists(dest_path):
                continue
                
            try:
                shutil.move(source_path, dest_path)
                print(f"Moved: {filename} -> {dest_folder}")
                moved_count += 1
            except Exception as e:
                print(f"Failed to move {filename}: {e}")
            break # Move to next file after finding a match

print(f"\nOrganization complete! Moved {moved_count} files from Downloads into the project.")