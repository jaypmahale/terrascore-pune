import pandas as pd
import numpy as np
import xgboost as xgb
import lightgbm as lgb
from sklearn.model_selection import KFold
from sklearn.metrics import mean_absolute_error, r2_score
import shap
import matplotlib.pyplot as plt
import joblib
import warnings

warnings.filterwarnings('ignore')

print("1. Loading the VAST Dataset...")
df = pd.read_csv('L3_Market/PUNE_VAST_DATASET.csv')

df = df.dropna(subset=['price_lakhs', 'area_sqft', 'water_scarcity_index'])
df['rating'] = df['rating'].fillna(df['rating'].mean())
df['risk_score'] = df['risk_score'].fillna(0)
df['total_complaints'] = df['total_complaints'].fillna(0)

print("2. Preparing Features...")
features = [
    'area_sqft', 'bhk', 'bathroom', 'rating', 'builder_tier', 'risk_score', 'total_complaints',
    'water_scarcity_index', 'avg_water_level_m', 'avg_level_change_m', 'manual_avg_water_level_m', 'is_water_crisis_zone',
    'avg_aqi', 'avg_pm25', 'max_daily_rain_mm', 'all_time_max_rain_mm', 'dist_flood_zone_km', 'dist_river_km',
    'dist_metro_km', 'dist_upcoming_metro_km', 'dist_nearest_it_park_km',
    'dist_highway_km', 'dist_mall_km', 'dist_transport_hub_km', 'dist_top_hospital_km', 'dist_top_school_km', 'dist_ring_road_interchange_km',
    'ward_population'
]
features = [f for f in features if f in df.columns]

df_encoded = pd.get_dummies(df, columns=['name'], drop_first=True)
ward_cols = [col for col in df_encoded.columns if col.startswith('name_')]
X = df_encoded[features + ward_cols].select_dtypes(include=[np.number])
y = np.log1p(df_encoded['price_lakhs'])

print(f"Training Ensemble on {X.shape[1]} features and {len(X)} rows...")

# 3. 5-Fold Cross Validation
kf = KFold(n_splits=5, shuffle=True, random_state=42)
xgb_models = []
lgb_models = []
mae_scores = []
r2_scores = []

for fold, (train_idx, test_idx) in enumerate(kf.split(X)):
    X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
    y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]
    
    # Train XGBoost
    xgb_model = xgb.XGBRegressor(n_estimators=300, learning_rate=0.05, max_depth=6, random_state=42)
    xgb_model.fit(X_train, y_train)
    
    # Train LightGBM
    lgb_model = lgb.LGBMRegressor(n_estimators=300, learning_rate=0.05, max_depth=6, random_state=42, verbose=-1)
    lgb_model.fit(X_train, y_train)
    
    # Ensemble Prediction (Average of both models)
    preds = (xgb_model.predict(X_test) + lgb_model.predict(X_test)) / 2.0
    
    # Convert back from log
    y_test_actual = np.expm1(y_test)
    preds_actual = np.expm1(preds)
    
    mae_scores.append(mean_absolute_error(y_test_actual, preds_actual))
    r2_scores.append(r2_score(y_test_actual, preds_actual))
    xgb_models.append(xgb_model)
    lgb_models.append(lgb_model)

print(f"\n--- CROSS-VALIDATION RESULTS (5 Folds) ---")
print(f"Average MAE: ₹{np.mean(mae_scores):.2f} Lakhs")
print(f"Average R-squared: {np.mean(r2_scores):.3f}")

# Save the best XGBoost model for the API/UI
joblib.dump(xgb_models[0], 'L3_Market/xgb_model.joblib')
print("Saved model to L3_Market/xgb_model.joblib")

# 4. SHAP for the best model
print("\n4. Calculating SHAP Values...")
explainer = shap.TreeExplainer(xgb_models[0])
shap_values = explainer.shap_values(X)

plt.figure(figsize=(12, 8))
shap.summary_plot(shap_values, X, show=False, max_display=15)
plt.tight_layout()
plt.savefig('L3_Market/shap_summary_ensemble.png', dpi=300)

# 5. Apply predictions to the REAL dataset
print("\n5. Applying Ensemble to the original 2400 properties...")
real_df = pd.read_csv('L3_Market/PUNE_FINAL_WITH_IGR.csv')
real_encoded = pd.get_dummies(real_df, columns=['name'], drop_first=True)
real_X = real_encoded[features + ward_cols].select_dtypes(include=[np.number])

# Average predictions across all 5 folds
fold_preds = []
for i in range(5):
    p = (xgb_models[i].predict(real_X) + lgb_models[i].predict(real_X)) / 2.0
    fold_preds.append(np.expm1(p))

real_df['predicted_fair_price'] = np.mean(fold_preds, axis=0)
real_df['price_difference'] = real_df['price_lakhs'] - real_df['predicted_fair_price']
real_df['percent_diff'] = (real_df['price_difference'] / real_df['predicted_fair_price']) * 100

real_df.to_csv('L3_Market/PUNE_FINAL_PREDICTIONS.csv', index=False)
print("SUCCESS! Dataset expanded, model ensemble trained, and predictions saved.")