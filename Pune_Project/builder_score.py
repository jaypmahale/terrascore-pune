import pandas as pd
import json
import ast

# 1. Load the downloaded MahaRERA data
df = pd.read_csv('L3_Market/maharera_pune.csv')

# 2. Clean the complaints column to count them
def count_complaints(c):
    if pd.isna(c):
        return 0
    if isinstance(c, int):
        return c
    try:
        # If it's a string representing a JSON list
        parsed = ast.literal_eval(c) if isinstance(c, str) and c.startswith('[') else json.loads(c)
        return len(parsed)
    except:
        return 1 # If there's a string but we can't parse it, assume at least 1

df['complaint_count'] = df['complaints'].apply(count_complaints)

# 3. Clean delay days (ensure it's numeric)
if 'completionDelayDays' in df.columns:
    df['delay_days'] = pd.to_numeric(df['completionDelayDays'], errors='coerce').fillna(0)
else:
    df['delay_days'] = 0

# 4. Group by the Developer (Builder)
builder_risk = df.groupby('developer').agg(
    total_projects=('projectName', 'count'),
    total_complaints=('complaint_count', 'sum'),
    avg_delay_days=('delay_days', 'mean')
).reset_index()

# 5. Create a Risk Score (Simple Logic: 0 is best, 10 is worst)
# Penalize heavily for complaints, moderately for delays
builder_risk['risk_score'] = (builder_risk['total_complaints'] * 2) + (builder_risk['avg_delay_days'] / 30)
builder_risk['risk_score'] = builder_risk['risk_score'].clip(upper=10) # Max score is 10

# 6. Save the final Builder Risk dataset
builder_risk.to_csv('L3_Market/builder_risk_processed.csv', index=False)

print(f"Processed {len(builder_risk)} unique builders.")
print(builder_risk.head())