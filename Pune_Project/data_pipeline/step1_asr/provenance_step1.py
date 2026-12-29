import hashlib
import json
from datetime import date
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
PROV = HERE.parent / "provenance.csv"
ASR_DIR = HERE.parent.parent / "L3_Market" / "asr"
RAW_DIR = ASR_DIR / "raw"
FLAT = ASR_DIR / "asr_pune_flat.csv"
LOC = ASR_DIR / "asr_pune_locality_benchmark.csv"


def sha256_file(path: Path) -> str:
    if not path.exists():
        return ""
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def raw_stats():
    files = sorted(RAW_DIR.glob("asr_taluka_*.json"))
    records = 0
    urban_rows = 0
    rural_rows = 0
    villages = set()
    urban_areas = set()

    for f in files:
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
        except Exception:
            continue
        records += len(data)
        for rec in data:
            v = (rec.get("taluka_value"), rec.get("village_value"))
            villages.add(v)
            if rec.get("urban_area"):
                urban_areas.add((v, rec.get("urban_value")))
            urban_rows += len(rec.get("urban_rows", []))
            rural_rows += len(rec.get("rural_rows", []))
    return {
        "raw_files": len(files),
        "raw_records": records,
        "villages": len(villages),
        "urban_areas": len(urban_areas),
        "raw_urban_rows": urban_rows,
        "raw_rural_rows": rural_rows,
    }


def main():
    stats = raw_stats()
    flat_rows = len(pd.read_csv(FLAT)) if FLAT.exists() else 0
    loc_rows = len(pd.read_csv(LOC)) if LOC.exists() else 0

    flat_cols = ""
    if FLAT.exists():
        try:
            flat_cols = ",".join(pd.read_csv(FLAT, nrows=0).columns.tolist())
        except Exception:
            pass

    row = {
        "dataset": "ASR Pune Ready Reckoner (eASR 2.0)",
        "source_org": "IGR Maharashtra / Department of Stamps & Registration",
        "url": "https://igreval.maharashtra.gov.in/eASR2.0/eASRCommon.aspx?hDistName=Pune",
        "date_retrieved": date.today().isoformat(),
        "licence": "Government public record",
        "rows": flat_rows,
        "columns": flat_cols,
        "spatial_resolution": "village / urban area / survey row",
        "temporal_resolution": "annual (2026-2027)",
        "sha256": sha256_file(FLAT) if FLAT.exists() else "",
        "notes": (
            f"raw_files={stats['raw_files']}; raw_records={stats['raw_records']}; "
            f"villages={stats['villages']}; urban_areas={stats['urban_areas']}; "
            f"raw_urban_rows={stats['raw_urban_rows']}; raw_rural_rows={stats['raw_rural_rows']}; "
            f"locality_benchmarks={loc_rows}; "
            "eASR 2.0 beta pagination redirects to frmMap.aspx under automation; "
            "locality benchmark uses page-1 survey rows (5 per locality). "
            "Cross-check with eASR 1.9 recommended."
        ),
        "file_path": str(FLAT),
    }

    PROV.parent.mkdir(parents=True, exist_ok=True)
    if PROV.exists():
        df = pd.read_csv(PROV, encoding="utf-8-sig")
        # Replace existing row for the same dataset instead of duplicating
        if "dataset" in df.columns:
            df = df[df["dataset"] != row["dataset"]]
        df = pd.concat([df, pd.DataFrame([row])], ignore_index=True)
    else:
        df = pd.DataFrame([row])

    df.to_csv(PROV, index=False, encoding="utf-8-sig")
    print(f"Provenance logged to {PROV}")
    print(f"  dataset: {row['dataset']}")
    print(f"  flat rows: {flat_rows}, locality benchmarks: {loc_rows}")
    print(f"  raw stats: {stats}")
    print(f"  sha256: {row['sha256'][:16]}...")


if __name__ == "__main__":
    main()