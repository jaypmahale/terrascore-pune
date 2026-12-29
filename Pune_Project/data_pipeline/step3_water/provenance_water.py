import hashlib
from datetime import date
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
MASTER = ROOT / "L3_Market" / "listings" / "pune_master_with_water_v2.csv"
PROV = ROOT / "data_pipeline" / "provenance.csv"


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda: f.read(65536), b""):
            h.update(b)
    return h.hexdigest()


def main():
    df = pd.read_csv(MASTER, low_memory=False)
    row = {
        "dataset": "Pune Water IDW Features (unified)",
        "source_org": "CGWB + manual piezometers (L2_Hazard/Groundwater) + telemetry_service.py IDW",
        "url": "local files",
        "date_retrieved": date.today().isoformat(),
        "licence": "Government public data / internal",
        "rows": len(df),
        "columns": "depth_idw_m, chg_idw_m, ws_idw, water_stress_tier, is_water_crisis_zone, is_water_crisis_zone_45, is_water_crisis_zone_65, water_stress_band",
        "spatial_resolution": "listing lat/lon via IDW",
        "temporal_resolution": "groundwater observations 2015+",
        "sha256": sha256(MASTER),
        "notes": (
            "IDW k=4 CGWB + k=3 manual; weight log1p(n)/(d+2)^1.5; "
            "blended depth 0.6*CGWB + 0.4*manual; ws=0.55*depth_norm+0.45*chg_norm; "
            "crisis threshold ws>=45; old 65 threshold retained; "
            "state groundwater file had no Pune rows; CGWB 49 stations, manual 66 stations; "
            "bounds p10_d=1.14 p95_d=8.57 p10_c=-0.323 p95_c=0.898"
        ),
        "file_path": str(MASTER),
    }
    PROV.parent.mkdir(parents=True, exist_ok=True)
    if PROV.exists():
        p = pd.read_csv(PROV, encoding="utf-8-sig")
        p = p[p["dataset"] != row["dataset"]] if "dataset" in p.columns else p
        p = pd.concat([p, pd.DataFrame([row])], ignore_index=True)
    else:
        p = pd.DataFrame([row])
    p.to_csv(PROV, index=False, encoding="utf-8-sig")
    print("Provenance logged:", PROV)


if __name__ == "__main__":
    main()