from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
GW_DIR = ROOT / "L2_Hazard" / "Groundwater"
MASTER = ROOT / "L3_Market" / "listings" / "pune_master_enriched_v1.csv"
OUT = ROOT / "L3_Market" / "listings" / "pune_master_with_water_v1.csv"

CGWB_FILE = GW_DIR / "cgwb_changes_depth.csv.csv"
STATE_FILE = GW_DIR / "state-groundwater-boards-changes-in-depth-to-water-level.csv"
MANUAL_FILE = GW_DIR / "groundwater-level-collected-manually.csv"

# Pune district bbox fallback
PUNE_LAT_MIN, PUNE_LAT_MAX = 18.3, 19.0
PUNE_LON_MIN, PUNE_LON_MAX = 73.6, 74.1

K_CGWB = 4
K_MANUAL = 3
MIN_OBS = 5
CRISIS_THRESHOLD = 65.0


def haversine_km_vec(lat1, lon1, lat2_arr, lon2_arr):
    lat1 = np.radians(lat1)
    lon1 = np.radians(lon1)
    lat2 = np.radians(lat2_arr)
    lon2 = np.radians(lon2_arr)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = np.sin(dlat / 2.0) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin(dlon / 2.0) ** 2
    return 6371.0 * 2.0 * np.arcsin(np.sqrt(a))


def filter_pune(df, require_state_district=True):
    if require_state_district and {"state_name", "district_name"}.issubset(df.columns):
        mask = (
            df["state_name"].astype(str).str.strip().str.lower().eq("maharashtra")
            & df["district_name"].astype(str).str.strip().str.lower().eq("pune")
        )
        sub = df[mask].copy()
        if len(sub) > 0:
            return sub
    # bbox fallback
    lat = pd.to_numeric(df.get("latitude"), errors="coerce")
    lon = pd.to_numeric(df.get("longitude"), errors="coerce")
    mask = (
        lat.between(PUNE_LAT_MIN, PUNE_LAT_MAX)
        & lon.between(PUNE_LON_MIN, PUNE_LON_MAX)
    )
    return df[mask].copy()


def load_cgwb_and_state():
    frames = []
    for path in [CGWB_FILE, STATE_FILE]:
        if not path.exists():
            print("Missing:", path)
            continue
        df = pd.read_csv(path, low_memory=False)
        print(path.name, "raw rows:", len(df), "cols:", df.columns.tolist())
        df = filter_pune(df, require_state_district=True)
        if df.empty:
            print("  no Pune rows after filter")
            continue
        df["date"] = pd.to_datetime(df["date"], errors="coerce")
        df["currentlevel"] = pd.to_numeric(df["currentlevel"], errors="coerce")
        df["level_diff"] = pd.to_numeric(df["level_diff"], errors="coerce")
        df["latitude"] = pd.to_numeric(df["latitude"], errors="coerce")
        df["longitude"] = pd.to_numeric(df["longitude"], errors="coerce")
        df = df.dropna(subset=["latitude", "longitude", "currentlevel"])
        if "date" in df.columns:
            df = df[df["date"].notna()]
            df = df[df["date"] >= pd.Timestamp("2015-01-01")]
        df["source_file"] = path.name
        frames.append(df)
    if not frames:
        raise SystemExit("No CGWB/state Pune groundwater rows found")
    all_df = pd.concat(frames, ignore_index=True)
    print("Combined CGWB/state Pune rows:", len(all_df))
    return all_df


def aggregate_cgwb(df):
    df = df.copy()
    df["station_name"] = df["station_name"].astype(str).str.strip()
    df = df.dropna(subset=["station_name", "latitude", "longitude", "currentlevel"])
    agg = df.groupby(["station_name", "latitude", "longitude"], dropna=False).agg(
        n=("currentlevel", "count"),
        depth=("currentlevel", "median"),
        chg=("level_diff", "median"),
        date_min=("date", "min"),
        date_max=("date", "max"),
        sources=("source_file", lambda s: ",".join(sorted(set(s)))),
    ).reset_index()
    agg = agg[agg["n"] >= MIN_OBS].copy()
    agg = agg.dropna(subset=["depth", "chg"])
    print("CGWB valid stations:", len(agg), "| rows:", len(df), "-> filtered", len(agg))
    return agg


def load_manual():
    if not MANUAL_FILE.exists():
        print("Missing manual file")
        return pd.DataFrame()
    df = pd.read_csv(MANUAL_FILE, low_memory=False)
    print(MANUAL_FILE.name, "raw rows:", len(df), "cols:", df.columns.tolist())
    df = filter_pune(df, require_state_district=False)
    if df.empty:
        print("  no Pune manual rows")
        return pd.DataFrame()
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df["latitude"] = pd.to_numeric(df["latitude"], errors="coerce")
    df["longitude"] = pd.to_numeric(df["longitude"], errors="coerce")
    df["data_value"] = pd.to_numeric(df["data_value"], errors="coerce")
    if "data_type_description" in df.columns:
        df = df[df["data_type_description"].astype(str).str.contains("Water Level", case=False, na=False)]
    df = df.dropna(subset=["latitude", "longitude", "data_value"])
    if "date" in df.columns:
        df = df[df["date"].notna()]
        df = df[df["date"] >= pd.Timestamp("2015-01-01")]
    print("Manual Pune rows after filters:", len(df))
    return df


def aggregate_manual(df):
    if df.empty:
        return pd.DataFrame()
    df["station_name"] = df["station_name"].astype(str).str.strip()
    df = df.dropna(subset=["station_name", "latitude", "longitude", "data_value"])
    agg = df.groupby(["station_name", "latitude", "longitude"], dropna=False).agg(
        n=("data_value", "count"),
        depth=("data_value", "median"),
        date_min=("date", "min"),
        date_max=("date", "max"),
    ).reset_index()
    agg = agg[agg["n"] >= MIN_OBS].copy()
    agg = agg.dropna(subset=["depth"])
    print("Manual valid stations:", len(agg))
    return agg


def compute_bounds(cgwb, manual):
    depth_vals = np.concatenate([
        cgwb["depth"].to_numpy(dtype=float),
        manual["depth"].to_numpy(dtype=float) if not manual.empty else np.array([])
    ])
    chg_vals = cgwb["chg"].to_numpy(dtype=float)
    depth_vals = depth_vals[np.isfinite(depth_vals)]
    chg_vals = chg_vals[np.isfinite(chg_vals)]
    bounds = {
        "p10_d": float(np.percentile(depth_vals, 10)) if len(depth_vals) else 0.0,
        "p95_d": float(np.percentile(depth_vals, 95)) if len(depth_vals) else 1.0,
        "p10_c": float(np.percentile(chg_vals, 10)) if len(chg_vals) else 0.0,
        "p95_c": float(np.percentile(chg_vals, 95)) if len(chg_vals) else 1.0,
    }
    print("Bounds:", bounds)
    return bounds


def compute_idw(lat, lon, cgwb, manual, bounds):
    d_c = haversine_km_vec(lat, lon, cgwb["latitude"].to_numpy(), cgwb["longitude"].to_numpy())
    idx = np.argsort(d_c)[:K_CGWB]
    top = cgwb.iloc[idx]
    w = np.log1p(top["n"].to_numpy(dtype=float)) / ((d_c[idx] + 2.0) ** 1.5)
    if w.sum() <= 0:
        w = np.ones(len(top), dtype=float)
    w = w / w.sum()
    idw_depth = float(np.sum(top["depth"].to_numpy(dtype=float) * w))
    idw_chg = float(np.sum(top["chg"].to_numpy(dtype=float) * w))
    top_wells = top["station_name"].astype(str).tolist()

    mw_depth = None
    if not manual.empty:
        d_m = haversine_km_vec(lat, lon, manual["latitude"].to_numpy(), manual["longitude"].to_numpy())
        idx_m = np.argsort(d_m)[:K_MANUAL]
        top_m = manual.iloc[idx_m]
        w_m = np.log1p(top_m["n"].to_numpy(dtype=float)) / ((d_m[idx_m] + 2.0) ** 1.5)
        if w_m.sum() <= 0:
            w_m = np.ones(len(top_m), dtype=float)
        w_m = w_m / w_m.sum()
        mw_depth = float(np.sum(top_m["depth"].to_numpy(dtype=float) * w_m))
        blended_depth = 0.6 * idw_depth + 0.4 * mw_depth
    else:
        blended_depth = idw_depth

    d_norm = max(0.0, min(1.0, (blended_depth - bounds["p10_d"]) / max(0.5, bounds["p95_d"] - bounds["p10_d"])))
    c_norm = max(0.0, min(1.0, (idw_chg - bounds["p10_c"]) / max(0.2, bounds["p95_c"] - bounds["p10_c"])))
    ws = round(((0.55 * d_norm) + (0.45 * c_norm)) * 100.0, 1)

    if ws >= 72.0:
        tier = "Over-Exploited"
    elif ws >= 45.0:
        tier = "Semi-Critical"
    else:
        tier = "Safe"

    return {
        "depth_idw_m": round(blended_depth, 2),
        "cgwb_depth_idw_m": round(idw_depth, 2),
        "manual_depth_idw_m": round(mw_depth, 2) if mw_depth is not None else None,
        "chg_idw_m": round(idw_chg, 2),
        "ws_idw": ws,
        "water_stress_tier": tier,
        "is_water_crisis_zone": bool(ws >= CRISIS_THRESHOLD),
        "idw_top_wells": ",".join(top_wells),
        "idw_method": "idw_k4_cgwb_plus_k3_manual",
    }


def main():
    print("Loading groundwater...")
    cgwb_raw = load_cgwb_and_state()
    cgwb = aggregate_cgwb(cgwb_raw)
    manual_raw = load_manual()
    manual = aggregate_manual(manual_raw)
    if cgwb.empty:
        raise SystemExit("No valid CGWB stations after aggregation")

    bounds = compute_bounds(cgwb, manual)

    df = pd.read_csv(MASTER, low_memory=False)
    print("Master rows:", len(df), "| cols:", len(df.columns))
    if "latitude" not in df.columns or "longitude" not in df.columns:
        raise SystemExit("latitude/longitude missing in master")

    # ensure numeric coords
    df["latitude"] = pd.to_numeric(df["latitude"], errors="coerce")
    df["longitude"] = pd.to_numeric(df["longitude"], errors="coerce")
    valid_coords = df["latitude"].notna() & df["longitude"].notna()
    print("Rows with valid coords:", valid_coords.sum())

    results = []
    for idx, row in df.iterrows():
        if not valid_coords.loc[idx]:
            results.append({
                "depth_idw_m": None, "cgwb_depth_idw_m": None,
                "manual_depth_idw_m": None, "chg_idw_m": None,
                "ws_idw": None, "water_stress_tier": None,
                "is_water_crisis_zone": None, "idw_top_wells": None,
                "idw_method": "no_coords",
            })
            continue
        res = compute_idw(float(row["latitude"]), float(row["longitude"]), cgwb, manual, bounds)
        results.append(res)

    res_df = pd.DataFrame(results)
    for c in res_df.columns:
        df[c] = res_df[c].values

    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")

    print(f"\nWrote {len(df)} rows -> {OUT}")
    print("Water stress tier:\n", df["water_stress_tier"].value_counts(dropna=False).to_string())
    print("is_water_crisis_zone:\n", df["is_water_crisis_zone"].value_counts(dropna=False).to_string())
    print("ws_idw quantiles:")
    print(df["ws_idw"].quantile([0.1, 0.25, 0.5, 0.75, 0.9]).to_string())
    print("\nSample:")
    cols = [
        "project_name", "locality_raw", "latitude", "longitude",
        "depth_idw_m", "chg_idw_m", "ws_idw",
        "water_stress_tier", "is_water_crisis_zone"
    ]
    print(df[cols].head(15).to_string(index=False))


if __name__ == "__main__":
    main()