import pandas as pd
import os

print("Searching for Groundwater files...\n")

# Look for the CGWB CSV file
file_path = 'L2_Hazard/Groundwater/cgwb_changes_depth.csv'

if not os.path.exists(file_path):
    # Fallback to search
    for root, dirs, files in os.walk('L2_Hazard/Groundwater'):
        for file in files:
            if 'cgwb' in file.lower() and file.endswith('.csv'):
                file_path = os.path.join(root, file)
                break

if not os.path.exists(file_path):
    print("Could not find the CGWB groundwater file!")
    exit()

print(f"Reading file: {file_path}\n")

try:
    df = pd.read_csv(file_path)
    print("--- COLUMNS FOUND ---")
    print(list(df.columns))
    
    print("\n--- FIRST 5 ROWS ---")
    print(df.head())
    
except Exception as e:
    print(f"Error reading the file: {e}")