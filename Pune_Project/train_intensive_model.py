import pandas as pd
import numpy as np
import xgboost as xgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score
import shap
import matplotlib.pyplot as plt
import warnings

warnings.filterwarnings('ignore')

print("1. Loading PUNE_FINAL_WITH_IGR.csv...")
df = pd.read_csv('L3_Market/PUNE_FINAL_WITH_IGR.csv')

# Clean missing values
df = df.dropna(subset=['price_lakhs', 'area_sqft', 'water_scarcity_index'])
df['rating'] = df['rating'].fillna(df['rating'].mean())
df['risk_score'] = df['risk_score'].fillna(0)
df['total_complaints'] = df['total_complaints'].fillna(0)

print("2. Engineering Final Derived Features...")
# How much closer will this property be to a metro in the future?
df['metro_improvement_km'] = df['dist_metro_km'] - df['dist_upcoming_metro_km']

# 3. Define the Ultimate Feature Set (Excluding Leakage)
features = [
    # Property & Builder
    'area_sqft', 'bhk', 'bathroom', 'rating', 'builder_tier', 'risk_score', 'total_complaints',
    # Water USP
    'water_scarcity_index', 'avg_water_level_m', 'avg_level_change_m', 'manual_avg_water_level_m', 'is_water_crisis_zone',
    # Climate & Hazard
    'avg_aqi', 'avg_pm25', 'max_daily_rain_mm', 'all_time_max_rain_mm', 'dist_flood_zone_km', 'dist_river_km',
    # Infrastructure
    'dist_metro_km', 'dist_upcoming_metro_km', 'metro_improvement_km', 'dist_nearest_it_park_km',
    'dist_highway_km', 'dist_mall_km', 'dist_transport_hub_km', 'dist_top_hospital_km', 'dist_top_school_km', 'dist_ring_road_interchange_km',
    # Socio-Economic
    'ward_population'
]

# Ensure all features exist in the dataset
features = [f for f in features if f in df.columns]

# One-hot encode wards
df_encoded = pd.get_dummies(df, columns=['name'], drop_first=True)
ward_cols = [col for col in df_encoded.columns if col.startswith('name_')]
X = df_encoded[features + ward_cols]

# THE FIX: Only keep numeric columns (drop all text like name_property)
X = X.select_dtypes(include=[np.number])
print(f"Final feature count passed to XGBoost: {X.shape[1]}")

# 4. Target Transformation (Log1p for right-skewed real estate prices)
y = df_encoded['price_lakhs']
y_log = np.log1p(y)

print(f"Training on {len(features)} numerical features + {len(ward_cols)} ward locations...")
X_train, X_test, y_train_log, y_test_log = train_test_split(X, y_log, test_size=0.2, random_state=42)

print("3. Training Intensive XGBoost Model...")
model = xgb.XGBRegressor(
    n_estimators=500,           # Increased trees
    learning_rate=0.03,         # Slower learning for better convergence
    max_depth=7,
    subsample=0.8,              # Prevent overfitting
    colsample_bytree=0.8,
    random_state=42
)
model.fit(X_train, y_train_log)

# Evaluate (Convert back from log scale)
predictions_log = model.predict(X_test)
predictions = np.expm1(predictions_log)
y_test_actual = np.expm1(y_test_log)

mae = mean_absolute_error(y_test_actual, predictions)
r2 = r2_score(y_test_actual, predictions)

print(f"\n--- INTENSIVE MODEL PERFORMANCE ---")
print(f"Mean Absolute Error (MAE): ₹{mae:.2f} Lakhs")
print(f"R-squared (R2): {r2:.3f} (Closer to 1.0 is better)")

# 5. SHAP Explainability
print("\n4. Calculating SHAP Values...")
explainer = shap.TreeExplainer(model)
shap_values = explainer.shap_values(X)

# Save SHAP Summary Plot
plt.figure(figsize=(12, 8))
shap.summary_plot(shap_values, X, show=False, max_display=15)
plt.tight_layout()
plt.savefig('L3_Market/shap_summary_final.png', dpi=300)
print("Saved SHAP Summary Plot to L3_Market/shap_summary_final.png")

# 6. Water Scarcity Impact (Using the real prices)
df['predicted_fair_price'] = np.expm1(model.predict(X))
safe_avg = df[df['is_water_crisis_zone'] == 0]['predicted_fair_price'].mean()
crisis_avg = df[df['is_water_crisis_zone'] == 1]['predicted_fair_price'].mean()

print("\n--- 🚨 WATER SCARCITY IMPACT 🚨 ---")
print(f"Average Fair Price (Safe Zones): ₹{safe_avg:.2f} Lakhs")
print(f"Average Fair Price (Crisis Zones): ₹{crisis_avg:.2f} Lakhs")
print(f"AI Valuation Penalty for Water Crisis: ₹{safe_avg - crisis_avg:.2f} Lakhs")

# Save final predictions for LLM
df.to_csv('L3_Market/PUNE_FINAL_PREDICTIONS.csv', index=False)
print("\nSaved complete predictions to PUNE_FINAL_PREDICTIONS.csv")