import pandas as pd
import re
import warnings

warnings.filterwarnings('ignore')

print("1. Loading your advanced dataset...")
try:
    df = pd.read_csv('L3_Market/PUNE_ADVANCED_DATASET.csv')
except FileNotFoundError:
    print("Error: PUNE_ADVANCED_DATASET.csv not found. Please ensure the file is in the L3_Market folder.")
    exit()

print(f"Loaded {len(df)} properties. Scanning for potential CTS/Survey numbers...")

# Define regex patterns for common CTS and Survey number formats in Pune
# Examples: CTS 123, Survey No 45/1, Gat No 67, S.No. 89/2A
patterns = [
    r'CTS\s*(?:No\.?)?\s*(\d+[/A-Za-z]*)',        # Matches CTS 123, CTS No. 45/1
    r'Survey\s*(?:No\.?)?\s*(\d+[/A-Za-z]*)',     # Matches Survey No 45/1
    r'Gat\s*(?:No\.?)?\s*(\d+[/A-Za-z]*)',        # Matches Gat No 67
    r'S\.?\s*No\.?\s*(\d+[/A-Za-z]*)'             # Matches S.No. 89/2A
]

def extract_id(text):
    if pd.isna(text):
        return None
    text = str(text)
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            return match.group(0).strip() # Return the full matched string
    return None

# Apply the extraction function to the 'name_property' and 'location' columns
df['potential_id'] = df['name_property'].apply(extract_id)
# If no ID found in the name, try the location column
df.loc[df['potential_id'].isna(), 'potential_id'] = df.loc[df['potential_id'].isna(), 'location'].apply(extract_id)

# Create a clean dataframe with just the useful columns for your search
search_list = df[['name_property', 'location', 'name', 'potential_id']].dropna(subset=['potential_id'])

# Save the results to a new CSV file
output_path = 'L3_Market/pune_property_ids_for_igr.csv'
search_list.to_csv(output_path, index=False)

print(f"\nSUCCESS! Found {len(search_list)} potential property identifiers.")
print(f"Saved the list to: {output_path}")
print("\nHere are the first 10 identifiers found:")
print(search_list.head(10).to_string())