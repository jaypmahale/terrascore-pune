import pandas as pd
import os

print("Searching the entire project folder for AQI files...\n")

# Search for any file containing 'station', 'aqi', 'city', or 'air'
aqi_file_path = None
for root, dirs, files in os.walk('.'):
    for file in files:
        file_lower = file.lower()
        if ('station' in file_lower or 'aqi' in file_lower or 'city' in file_lower or 'air' in file_lower) and (file_lower.endswith('.csv') or file_lower.endswith('.xlsx')):
            aqi_file_path = os.path.join(root, file)
            break
    if aqi_file_path:
        break

if not aqi_file_path:
    print("Could not find any AQI/Station files in the project folder!")
    exit()

print(f"Found AQI file at: {aqi_file_path}\n")

try:
    # Read it based on extension
    if aqi_file_path.endswith('.csv'):
        df = pd.read_csv(aqi_file_path)
    else:
        df = pd.read_excel(aqi_file_path)
    
    print("--- COLUMNS FOUND ---")
    print(list(df.columns))
    
    print("\n--- FIRST 5 ROWS ---")
    print(df.head())
    
    print("\n--- DATA TYPES ---")
    print(df.dtypes)

except Exception as e:
    print(f"Error reading the file: {e}")