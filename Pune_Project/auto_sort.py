import os
import shutil

# The folder structure based on our master plan
folders = {
    "L1_Geospatial": [".geojson"],
    "L2_Hazard/Rainfall": [".nc"],
    "L2_Hazard/Groundwater": ["cgwb", "groundwater"],
    "L2_Hazard/AirQuality": ["station", "air_quality", "city_info", "data_dictionary", "dataset-metadata"],
    "L2_Hazard/Flood_Rivers": ["mula", "mutha", "river"],
    "L3_Market": ["pune_real_estate", "pune update", "pune_data"],
    "L4_Infra": ["pune-in-1259229"],
    "L5_Socio_Civic": ["census", "ncrb", "udise"], # For future files
    "L6_Legal": ["rera", "maharera"], # For future files
    "Junk_To_Ignore": ["buzdealz", "deepseek", "riya", "student", "ass7", "ass2", "archive", "miniconda", "qgis"]
}

# Create the folders
for folder in folders.keys():
    os.makedirs(folder, exist_ok=True)
os.makedirs("L0_Metadata", exist_ok=True)

# Get all files in the current directory
files = [f for f in os.listdir('.') if os.path.isfile(f) and f != 'auto_sort.py']

moved_count = 0

for file in files:
    file_lower = file.lower()
    moved = False
    
    # 1. Sort by extensions first
    if file_lower.endswith('.geojson'):
        shutil.move(file, os.path.join("L1_Geospatial", file))
        moved = True
    elif file_lower.endswith('.nc'):
        shutil.move(file, os.path.join("L2_Hazard/Rainfall", file))
        moved = True
        
    # 2. Sort by keywords if not moved by extension
    if not moved:
        for folder, keywords in folders.items():
            if any(keyword in file_lower for keyword in keywords):
                shutil.move(file, os.path.join(folder, file))
                moved = True
                break
                
    # 3. Catch-all for specific Excel files we know about
    if not moved and file_lower.endswith(('.xlsx', '.csv')):
        if "air_quality" not in file_lower and "cgwb" not in file_lower:
             shutil.move(file, os.path.join("L3_Market", file))
             moved = True

    # 4. Move the README
    if not moved and "readme" in file_lower:
        shutil.move(file, os.path.join("L0_Metadata", file))
        moved = True

    if moved:
        moved_count += 1

print(f"Successfully organized {moved_count} files into their proper dataset folders!")