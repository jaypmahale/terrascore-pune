"""
ingest_rag.py — Offline / Local Vector Ingestion Script for TERRASCORE RAG

Converts all 2,400 properties in L3_Market/PUNE_FINAL_PREDICTIONS.csv into
structured text documents, generates vector embeddings via Ollama (nomic-embed-text),
and persists them in batches into a local ChromaDB vector store (chroma_pune_db/).

Usage:
  1. pip install -r requirements_rag.txt
  2. Start Ollama (D:\\OllamaWindows\\ollama.exe serve with OLLAMA_MODELS=D:\\OllamaModels)
  3. ollama pull nomic-embed-text
  4. python ingest_rag.py
"""

from pathlib import Path
import gc
import time
import pandas as pd
import requests

BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "L3_Market" / "PUNE_FINAL_PREDICTIONS.csv"
CHROMA_DIR = BASE_DIR / "chroma_pune_db"
COLLECTION_NAME = "pune_properties_rag"
OLLAMA_BASE_URL = "http://127.0.0.1:11434"
EMBED_MODEL = "nomic-embed-text"
BATCH_SIZE = 16


def row_to_document_text(row: pd.Series) -> str:
    asking = float(row.get("price_lakhs", 0) or 0)
    fair = float(row.get("predicted_fair_price", 0) or 0)
    igr = float(row.get("synthetic_igr_registered_price_lakhs", 0) or 0)
    pct_diff = float(row.get("percent_diff", 0) or 0)
    water_idx = float(row.get("water_scarcity_index", 0) or 0)
    crisis = "YES (Water Crisis Zone)" if int(row.get("is_water_crisis_zone", 0) or 0) == 1 else "NO (Safe)"
    gw_depth = float(row.get("avg_water_level_m", 0) or 0)
    gw_chg = float(row.get("avg_level_change_m", 0) or 0)
    aqi = float(row.get("avg_aqi", 0) or 0)
    rain = float(row.get("max_daily_rain_mm", 0) or 0)

    return (
        f"Property: {row.get('name_property', 'Unknown')} | "
        f"Loc: {row.get('location', 'Pune')} (Ward: {row.get('name', 'Unknown')}) | "
        f"Builder: {row.get('extracted_builder', 'Unknown')} T{row.get('builder_tier', 'NA')} "
        f"RERA {float(row.get('risk_score', 0) or 0):.1f} ({int(row.get('total_complaints', 0) or 0)} complaints) | "
        f"{int(float(row.get('bhk', 0) or 0))}BHK {int(float(row.get('area_sqft', 0) or 0))}sqft | "
        f"Ask ₹{asking:.1f}L Fair ₹{fair:.1f}L Gap {pct_diff:+.1f}% SynIGR ₹{igr:.1f}L | "
        f"Water {water_idx:.1f}/100 ({crisis}) GW {gw_depth:.1f}m ({gw_chg:+.2f}m/yr) "
        f"River {float(row.get('dist_river_km', 0) or 0):.1f}km Rain {rain:.0f}mm AQI {aqi:.0f} | "
        f"Metro {row.get('nearest_metro', 'NA')} {float(row.get('dist_metro_km', 0) or 0):.1f}km, "
        f"UpMetro {row.get('nearest_upcoming_metro', 'NA')} {float(row.get('dist_upcoming_metro_km', 0) or 0):.1f}km, "
        f"IT {row.get('nearest_it_park', 'NA')} {float(row.get('dist_nearest_it_park_km', 0) or 0):.1f}km, "
        f"Hosp {float(row.get('dist_top_hospital_km', 0) or 0):.1f}km School {float(row.get('dist_top_school_km', 0) or 0):.1f}km."
    )


def preflight_ollama():
    print(f"0. Checking Ollama at {OLLAMA_BASE_URL}...", flush=True)
    try:
        r = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=5)
        r.raise_for_status()
    except Exception as exc:
        raise SystemExit(
            f"[ERROR] Ollama server is not reachable at {OLLAMA_BASE_URL} ({exc}).\n"
            f"Run `ollama serve` in Terminal 1 first!"
        )

    models = [m.get("name", "") for m in r.json().get("models", [])]
    if not any(EMBED_MODEL in m for m in models):
        raise SystemExit(
            f"[ERROR] '{EMBED_MODEL}' is not found in Ollama models ({models}).\n"
            f"Run `$env:OLLAMA_MODELS = 'D:\\OllamaModels'; ollama pull {EMBED_MODEL}` first!"
        )
    print(f"   Ollama OK. Detected '{EMBED_MODEL}'.", flush=True)


def main():
    try:
        from langchain_core.documents import Document
        from langchain_ollama import OllamaEmbeddings
        from langchain_chroma import Chroma
    except ImportError as exc:
        raise SystemExit(
            f"Missing RAG dependencies ({exc}). Run: pip install -r requirements_rag.txt"
        )

    preflight_ollama()

    print(f"1. Reading {CSV_PATH}...", flush=True)
    df = pd.read_csv(CSV_PATH)
    docs = []
    ids = []
    for idx, row in df.iterrows():
        ids.append(f"prop_{int(idx)}")
        docs.append(
            Document(
                page_content=row_to_document_text(row),
                metadata={
                    "row_idx": int(idx),
                    "name_property": str(row.get("name_property", "")),
                    "location": str(row.get("location", "")),
                    "ward": str(row.get("name", "")),
                    "price_lakhs": float(row.get("price_lakhs", 0) or 0),
                    "predicted_fair_price": float(row.get("predicted_fair_price", 0) or 0),
                    "percent_diff": float(row.get("percent_diff", 0) or 0),
                    "water_scarcity_index": float(row.get("water_scarcity_index", 0) or 0),
                    "is_water_crisis_zone": int(row.get("is_water_crisis_zone", 0) or 0),
                    "avg_aqi": float(row.get("avg_aqi", 0) or 0),
                },
            )
        )

    print(f"2. Testing single embedding warm-up with '{EMBED_MODEL}'...", flush=True)
    embeddings = OllamaEmbeddings(model=EMBED_MODEL, base_url=OLLAMA_BASE_URL)
    vec = embeddings.embed_query("Pune property water scarcity test")
    print(f"   Warm-up OK (vector dim = {len(vec)}).", flush=True)

    vectorstore = Chroma(
        collection_name=COLLECTION_NAME,
        embedding_function=embeddings,
        persist_directory=str(CHROMA_DIR),
    )

    existing_ids = set(vectorstore.get(include=[]).get("ids", []))
    if existing_ids:
        print(f"   Found {len(existing_ids)} already-embedded vectors in {CHROMA_DIR.name}/ (resuming).", flush=True)

    pending_pairs = [(doc, doc_id) for doc, doc_id in zip(docs, ids) if doc_id not in existing_ids]
    if not pending_pairs:
        print(f"\nSUCCESS! All {vectorstore._collection.count()} vectors are already persisted in {CHROMA_DIR}", flush=True)
        return

    pending_docs = [p[0] for p in pending_pairs]
    pending_ids = [p[1] for p in pending_pairs]
    total = len(pending_docs)
    total_batches = (total + BATCH_SIZE - 1) // BATCH_SIZE
    t_start = time.time()

    print(f"3. Embedding {total} remaining documents in {total_batches} batches (batch size {BATCH_SIZE})...", flush=True)
    for b_idx in range(total_batches):
        start = b_idx * BATCH_SIZE
        end = min(total, start + BATCH_SIZE)
        batch_t0 = time.time()
        vectorstore.add_documents(documents=pending_docs[start:end], ids=pending_ids[start:end])
        gc.collect()
        dt = time.time() - batch_t0
        elapsed = time.time() - t_start
        pct = (end / total) * 100
        print(
            f"   [{b_idx + 1:02d}/{total_batches}] {end}/{total} ({pct:5.1f}%) · batch {dt:.1f}s · elapsed {elapsed:.1f}s",
            flush=True,
        )

    print(f"\nSUCCESS! Persisted {vectorstore._collection.count()} vectors to {CHROMA_DIR}", flush=True)


if __name__ == "__main__":
    main()
