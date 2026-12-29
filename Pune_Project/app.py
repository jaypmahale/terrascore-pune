import streamlit as st
import pandas as pd
import numpy as np
import requests
import folium
from streamlit_folium import st_folium
import plotly.graph_objects as go

# --- 1. CUSTOM CSS FOR INDUSTRIAL UI ---
st.set_page_config(page_title="Pune Real Estate AI", page_icon="🏙️", layout="wide")

st.markdown("""
<style>
    /* Hide Streamlit Default Header */
    #MainMenu {visibility: hidden;}
    header {visibility: hidden;}
    footer {visibility: hidden;}
    
    /* Global Background */
    .stApp {
        background-color: #0E1117;
        color: #FAFAFA;
    }
    
    /* Custom Cards */
    .kpi-card {
        background: linear-gradient(145deg, #1E2329, #262b33);
        border-radius: 12px;
        padding: 20px;
        box-shadow: 0 4px 15px rgba(0,0,0,0.2);
        text-align: center;
        border: 1px solid #333;
    }
    .kpi-title { font-size: 14px; color: #A0AAB5; text-transform: uppercase; letter-spacing: 1px; }
    .kpi-value { font-size: 28px; font-weight: bold; margin-top: 5px; }
    .kpi-delta { font-size: 14px; margin-top: 5px; }
    .text-red { color: #FF4B4B; }
    .text-green { color: #00CC96; }
    .text-yellow { color: #FFD700; }
    
    /* Property List Item */
    .prop-item {
        padding: 15px;
        border-radius: 8px;
        margin-bottom: 10px;
        cursor: pointer;
        border: 1px solid #333;
        background-color: #1E2329;
        transition: 0.3s;
    }
    .prop-item:hover { border-color: #00CC96; background-color: #262b33; }
    .prop-title { font-size: 16px; font-weight: bold; color: #FAFAFA; }
    .prop-sub { font-size: 13px; color: #A0AAB5; }
</style>
""", unsafe_allow_html=True)

# --- 2. DATA & STATE ---
@st.cache_data
def load_data():
    return pd.read_csv('L3_Market/PUNE_FINAL_PREDICTIONS.csv')

df = load_data()

if 'selected_prop_name' not in st.session_state:
    st.session_state.selected_prop_name = None

# --- 3. SIDEBAR ---
with st.sidebar:
    st.markdown("## 🎯 Your Search Criteria")
    selected_ward = st.selectbox("Select Locality / Ward", sorted(df['name'].dropna().unique()))
    
    st.markdown("---")
    st.markdown("## 👤 User Profile")
    intent = st.radio("I am looking for:", ["🏡 A place to live", "📈 An investment"])
    
    st.markdown("---")
    st.markdown("### Available Properties in this Ward")
    
    # Filter by ward
    ward_props = df[df['name'] == selected_ward].sort_values(by='price_lakhs')
    
    # Render property list as clickable blocks
    for idx, row in ward_props.iterrows():
        if st.button(f"🏢 {row['name_property']} (₹{row['price_lakhs']}L)", key=f"btn_{idx}", use_container_width=True):
            st.session_state.selected_prop_name = row['name_property']

# --- 4. MAIN DASHBOARD ---
if st.session_state.selected_prop_name:
    prop = df[df['name_property'] == st.session_state.selected_prop_name].iloc[0]
    
    st.markdown(f"# 📍 {prop['name_property']}")
    st.markdown(f"**{prop['location']}** | Ward: {prop['name']} | Builder Tier: {prop['builder_tier']}")
    
    # --- KPI CARDS ROW ---
    st.markdown("<br>", unsafe_allow_html=True)
    c1, c2, c3, c4 = st.columns(4)
    
    with c1:
        st.markdown(f"""
        <div class="kpi-card">
            <div class="kpi-title">Asking Price</div>
            <div class="kpi-value">₹{prop['price_lakhs']:.1f} L</div>
        </div>
        """, unsafe_allow_html=True)
    with c2:
        st.markdown(f"""
        <div class="kpi-card">
            <div class="kpi-title">AI Fair Value</div>
            <div class="kpi-value">₹{prop['predicted_fair_price']:.1f} L</div>
        </div>
        """, unsafe_allow_html=True)
    with c3:
        diff = prop['percent_diff']
        color = "text-red" if diff > 5 else ("text-green" if diff < -5 else "text-yellow")
        status = "Overpriced" if diff > 5 else ("Underpriced" if diff < -5 else "Fair")
        st.markdown(f"""
        <div class="kpi-card">
            <div class="kpi-title">Valuation Gap</div>
            <div class="kpi-value {color}">{diff:+.1f}%</div>
            <div class="kpi-delta {color}">{status}</div>
        </div>
        """, unsafe_allow_html=True)
    with c4:
        w_color = "text-red" if prop['is_water_crisis_zone'] == 1 else "text-green"
        w_status = "CRITICAL" if prop['is_water_crisis_zone'] == 1 else "SAFE"
        st.markdown(f"""
        <div class="kpi-card">
            <div class="kpi-title">Water Risk</div>
            <div class="kpi-value {w_color}">{prop['water_scarcity_index']:.1f}/100</div>
            <div class="kpi-delta {w_color}">{w_status}</div>
        </div>
        """, unsafe_allow_html=True)

    st.markdown("<br><br>", unsafe_allow_html=True)
    
    # --- MIDDLE SECTION (Map & Radar) ---
    col_map, col_radar = st.columns([1, 1])
    
    with col_map:
        st.markdown("### 🗺️ Locality Map")
        # Map centered on property
        m = folium.Map(location=[prop['latitude'], prop['longitude']], zoom_start=14, tiles="CartoDB dark_matter")
        
        # Plot all properties in the ward
        for idx, row in ward_props.iterrows():
            is_selected = (row['name_property'] == prop['name_property'])
            color = "green" if is_selected else "blue"
            folium.CircleMarker(
                location=[row['latitude'], row['longitude']],
                radius=8 if is_selected else 5,
                color=color,
                fill=True,
                fill_opacity=0.8,
                tooltip=f"{row['name_property']} (₹{row['price_lakhs']}L)"
            ).add_to(m)
            
        st_folium(m, use_container_width=True, height=400, returned_objects=[])

    with col_radar:
        st.markdown("### 📊 Dynamic Evaluation")
        
        # Dynamic weights based on user profile
        if "live" in intent:
            categories = ['Water Safety', 'Air Quality', 'Schools', 'Hospitals', 'Metro Access']
            values = [
                max(0, 100 - prop['water_scarcity_index']),
                max(0, 100 - (prop['avg_aqi'] / 3)),
                max(0, 100 - (prop['dist_top_school_km'] * 10)),
                max(0, 100 - (prop['dist_top_hospital_km'] * 10)),
                max(0, 100 - (prop['dist_metro_km'] * 10))
            ]
            chart_title = "Livability Score (Health & Convenience)"
        else:
            categories = ['Water Risk (Exit)', 'IT Park Prox.', 'Upcoming Metro', 'Builder Trust', 'Price Arbitrage']
            values = [
                max(0, 100 - prop['water_scarcity_index']),
                max(0, 100 - (prop['dist_nearest_it_park_km'] * 5)),
                max(0, 100 - (prop['dist_upcoming_metro_km'] * 10)),
                100 if prop['builder_tier'] == 1 else (70 if prop['builder_tier'] == 2 else 40),
                max(0, 100 - (diff * 2))
            ]
            chart_title = "Investment Score (Growth & Risk)"
            
        fig = go.Figure(data=go.Scatterpolar(
            r=values, theta=categories, fill='toself',
            fillcolor='rgba(0, 204, 150, 0.3)',
            line=dict(color='#00CC96', width=2),
            marker=dict(size=8, color='#00CC96')
        ))
        fig.update_layout(
            polar=dict(
                radialaxis=dict(visible=True, range=[0, 100], gridcolor="#333"),
                bgcolor="#1E2329"
            ),
            paper_bgcolor='rgba(0,0,0,0)',
            plot_bgcolor='rgba(0,0,0,0)',
            showlegend=False,
            margin=dict(t=40, b=40, l=40, r=40),
            title=dict(text=chart_title, font=dict(size=14, color="#A0AAB5")),
            height=350
        )
        st.plotly_chart(fig, use_container_width=True)

    # --- BOTTOM SECTION (LLM) ---
    st.markdown("---")
    st.markdown(f"### 🤖 AI Risk Audit (Profile: {intent})")
    
    if st.button("🧠 Run Full AI Analysis", type="primary", use_container_width=True):
        with st.spinner("Analyzing risks and generating objective advisory..."):
            
            intent_prompt = "Focus heavily on long-term livability, water security, and daily commute." if "live" in intent else "Focus heavily on resale value, future appreciation, and environmental risks that could erode ROI."
            
            prompt = f"""
            You are an objective, neutral AI Real Estate Risk Auditor in Pune. 
            DO NOT use sales language. DO NOT provoke the user to buy.
            
            Property: {prop['name_property']} in {prop['location']}
            User Intent: {intent}
            Valuation: Asking ₹{prop['price_lakhs']}L | AI Fair ₹{prop['predicted_fair_price']:.2f}L | IGR Registered ₹{prop['synthetic_igr_registered_price_lakhs']}L
            Water Scarcity Index: {prop['water_scarcity_index']:.1f}/100
            Water Crisis Zone: {"YES" if prop['is_water_crisis_zone'] == 1 else "NO"}
            
            Instructions: Write a 3-paragraph audit. {intent_prompt}
            1. Valuation: Is it overpriced? Compare Asking vs IGR vs AI.
            2. Risk: Detail the water scarcity and AQI impact.
            3. Advisory: Strict recommendation (Proceed, Negotiate, Avoid).
            """
            
            url = "http://localhost:11434/api/generate"
            payload = {"model": "llama3.2:1b", "prompt": prompt, "stream": False}
            
            try:
                response = requests.post(url, json=payload, timeout=120)
                st.info(response.json()['response'])
            except requests.exceptions.ConnectionError:
                st.error("⚠️ Could not connect to Ollama. Make sure the Ollama server is running in your terminal!")
else:
    # Show when no property is selected
    st.markdown("<br><br><br><br><br>", unsafe_allow_html=True)
    st.markdown("<h1 style='text-align: center; color: #A0AAB5;'>👈 Select a Ward and a Property from the sidebar to begin</h1>", unsafe_allow_html=True)