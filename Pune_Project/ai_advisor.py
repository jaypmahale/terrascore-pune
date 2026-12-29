import pandas as pd
import requests
import json

print("1. Loading final predictions from the Ensemble Model...")
df = pd.read_csv('L3_Market/PUNE_FINAL_PREDICTIONS.csv')

# Find a property that is overpriced AND in a Water Crisis Zone
target_props = df[(df['is_water_crisis_zone'] == 1) & (df['price_lakhs'] > df['predicted_fair_price'])]

# If no property matches, just pick the one with the highest water scarcity
if len(target_props) == 0:
    target_props = df.sort_values(by='water_scarcity_index', ascending=False)

prop = target_props.iloc[0]

print(f"\nTarget Property Selected: {prop['name_property']}")
print(f"Location: {prop['location']}")
print("Connecting to Local AI (Llama 3.2)...")

# 2. Construct a STRICT neutral prompt
prompt = f"""
You are an objective, neutral AI Real Estate Risk Auditor in Pune. 
Your job is to provide a factual, data-driven assessment of a property. 
DO NOT use sales language. DO NOT provoke the user to buy. DO NOT say "great investment" or "amazing opportunity". 
Keep the tone clinical, objective, and analytical.

Here is the property data:
- Property Name: {prop['name_property']}
- Location: {prop['location']} (Ward: {prop['name']})
- Asking Price: ₹{prop['price_lakhs']} Lakhs
- AI Fair Price Estimate: ₹{prop['predicted_fair_price']:.2f} Lakhs
- Overpricing Gap: {((prop['price_lakhs'] - prop['predicted_fair_price']) / prop['predicted_fair_price'] * 100):.1f}%

Environmental & Hazard Data:
- Water Scarcity Index: {prop['water_scarcity_index']:.1f}/100
- In Water Crisis Zone: {"YES" if prop['is_water_crisis_zone'] == 1 else "NO"}
- Groundwater Depth: {prop['avg_water_level_m']:.1f} meters
- Depletion Rate: {prop['avg_level_change_m']:.1f} meters/year
- AQI: {prop['avg_aqi']:.1f}

Infrastructure Data:
- Distance to Operational Metro: {prop['dist_metro_km']:.1f} km
- Distance to IT Park: {prop['dist_nearest_it_park_km']:.1f} km

Write a 3-paragraph objective audit:
1. Valuation Assessment: State the asking price vs AI fair price. Mention if the seller is overpricing the asset.
2. Risk Assessment: Factually state the water scarcity metrics and how they affect the long-term viability of the asset.
3. Final Advisory: Give a strict, neutral recommendation (e.g., "Proceed with caution", "Negotiate heavily", or "Avoid due to unpriced environmental risk"). No sales pitches.
"""

# 3. Send request to Local Ollama Server
url = "http://localhost:11434/api/generate"
payload = {
    "model": "llama3.2:1b", # Updated to the 1B parameter model
    "prompt": prompt,
    "stream": False
}

try:
    # Increased timeout to 120 seconds in case your CPU is slow
    response = requests.post(url, json=payload, timeout=120) 
    response.raise_for_status()
    result = response.json()
    
    print("\n==================================================")
    print("       NEUTRAL AI RISK ADVISORY (LLM OUTPUT)      ")
    print("==================================================\n")
    print(result['response'])
    print("\n==================================================")
    
except requests.exceptions.ConnectionError:
    print("\n[ERROR] Could not connect to Ollama.")
    print("Please make sure Window 1 (.\ollama serve) is still running!")
except Exception as e:
    print(f"\nAn error occurred: {e}")