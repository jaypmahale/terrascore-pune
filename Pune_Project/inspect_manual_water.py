import pandas as pd
import os
import glob

print("Searching for the manual groundwater file...")
# Search for files with 'manual' or 'groundwater' in the name
file_path = None
for root, dirs, files in os.walk('.'):
    for file in files:
        if ('manual' in file.lower() or 'groundwater' in file.lower()) and ('collected' in file.lower() or 'level' in file.lower()):
            if file.endswith('.csv') or file.endswith('.xlsx'):
                file_path = os.path.join(root, file)
                break
    if file_path: break

if not file_path:
    print("ERROR: Could not find the manual groundwater file in the project folder.")
    exit()

print(f"Found file: {file_path}\n")

# Read the file based on extension
if file_path.endswith('.csv'):
    df = pd.read_csv(file_path)
else:
    df = pd.read_excel(file_path)

print("--- COLUMNS FOUND ---")
print(list(df.columns))
print("\n--- FIRST 5 ROWS ---")
print(df.head())