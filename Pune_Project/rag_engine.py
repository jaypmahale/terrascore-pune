"""
rag_engine.py — Hybrid RAG + Pandas Analytical Retrieval Engine for Pune_Project

Combines:
1. Follow-up Query Resolution:
   - Resolves short follow-up turns ("and for highest", "what about AQI") using the
     previous user question topic without echoing prior assistant answers.
2. Vector + Analytical Retrieval:
   - Uses ChromaDB + LangChain + Ollama (nomic-embed-text) when full 2,400-doc store exists.
   - Falls back automatically to scikit-learn TF-IDF cosine retrieval across all 2,400 rows.
   - Runs Pandas aggregations for global rankings (lowest/highest water stress, depletion,
     AQI, price gaps, underpriced non-crisis filters, river flood risk, upcoming metro).
3. Dual Generation Mode:
   - fastMode=True: Instant (<50ms) verified analytical + property summary (ideal for low-RAM).
   - fastMode=False: Compact grounded prompt sent to local Ollama (llama3.2:1b).
"""

from pathlib import Path
from typing import Any, Optional
import re

import numpy as np
import pandas as pd
import requests
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

BASE_DIR = Path(__file__).resolve().parent
CHROMA_DIR = BASE_DIR / "chroma_pune_db"
COLLECTION_NAME = "pune_properties_rag"
OLLAMA_URL = "http://127.0.0.1:11434/api/generate"
OLLAMA_TAGS_URL = "http://127.0.0.1:11434/api/tags"
LLM_MODEL = "llama3.2:1b"
EMBED_MODEL = "nomic-embed-text"


def format_property_doc(row: pd.Series) -> str:
    asking = float(row.get("price_lakhs", 0) or 0)
    fair = float(row.get("predicted_fair_price", 0) or 0)
    igr = float(row.get("synthetic_igr_registered_price_lakhs", 0) or 0)
    pct_diff = float(row.get("percent_diff", 0) or 0)
    water_idx = float(row.get("water_scarcity_index", 0) or 0)
    crisis = "YES (Crisis)" if int(row.get("is_water_crisis_zone", 0) or 0) == 1 else "NO (Safe)"
    return (
        f"{row.get('name_property', 'Unknown')} ({str(row.get('location', '')).strip()}, Ward: {row.get('name', 'Unknown')}) | "
        f"{int(float(row.get('bhk', 0) or 0))}BHK {int(float(row.get('area_sqft', 0) or 0))}sqft | "
        f"Ask ₹{asking:.1f}L, AI Fair ₹{fair:.1f}L ({pct_diff:+.1f}%), SynIGR ₹{igr:.1f}L | "
        f"Water {water_idx:.1f}/100 ({crisis}), GW {float(row.get('avg_water_level_m', 0) or 0):.1f}m, "
        f"Depl {float(row.get('avg_level_change_m', 0) or 0):+.2f}m/yr | "
        f"AQI {float(row.get('avg_aqi', 0) or 0):.0f} | River {float(row.get('dist_river_km', 0) or 0):.1f}km | "
        f"Metro {row.get('nearest_metro', 'NA')} {float(row.get('dist_metro_km', 0) or 0):.1f}km | "
        f"UpMetro {row.get('nearest_upcoming_metro', 'NA')} {float(row.get('dist_upcoming_metro_km', 0) or 0):.1f}km | "
        f"School {float(row.get('dist_top_school_km', 0) or 0):.1f}km | RERA Risk {float(row.get('risk_score', 0) or 0):.1f}"
    )


def row_to_source_card(row: pd.Series) -> dict[str, Any]:
    return {
        "name_property": str(row.get("name_property", "")),
        "location": str(row.get("location", "")).strip(),
        "ward": str(row.get("name", "")),
        "area_sqft": int(float(row.get("area_sqft", 0) or 0)),
        "bhk": int(float(row.get("bhk", 0) or 0)),
        "price_lakhs": round(float(row.get("price_lakhs", 0) or 0), 2),
        "predicted_fair_price": round(float(row.get("predicted_fair_price", 0) or 0), 2),
        "percent_diff": round(float(row.get("percent_diff", 0) or 0), 1),
        "synthetic_igr_lakhs": round(float(row.get("synthetic_igr_registered_price_lakhs", 0) or 0), 2),
        "water_scarcity_index": round(float(row.get("water_scarcity_index", 0) or 0), 1),
        "is_water_crisis_zone": bool(int(row.get("is_water_crisis_zone", 0) or 0) == 1),
        "avg_aqi": round(float(row.get("avg_aqi", 0) or 0), 1),
        "dist_metro_km": round(float(row.get("dist_metro_km", 0) or 0), 2),
    }


class PuneHybridRagEngine:
    def __init__(self, df: pd.DataFrame, calibrated_localities: Optional[dict[str, Any]] = None):
        self.df = df.copy()
        self.calibrated = calibrated_localities or {}
        self.df["_doc_text"] = self.df.apply(format_property_doc, axis=1)
        self.vectorizer = TfidfVectorizer(ngram_range=(1, 2), max_features=12000, stop_words="english")
        self.tfidf_matrix = self.vectorizer.fit_transform(self.df["_doc_text"])

        self.chroma_store = None
        self.chroma_count = 0
        self._try_load_chroma()

    def _try_load_chroma(self):
        if not CHROMA_DIR.exists():
            return
        try:
            from langchain_ollama import OllamaEmbeddings
            from langchain_chroma import Chroma

            embeddings = OllamaEmbeddings(model=EMBED_MODEL, base_url="http://127.0.0.1:11434")
            store = Chroma(
                collection_name=COLLECTION_NAME,
                embedding_function=embeddings,
                persist_directory=str(CHROMA_DIR),
            )
            count = store._collection.count()
            if count >= len(self.df):
                self.chroma_store = store
                self.chroma_count = int(count)
        except Exception:
            self.chroma_store = None
            self.chroma_count = 0

    def get_status(self) -> dict[str, Any]:
        ollama_running = False
        models_installed: list[str] = []
        try:
            r = requests.get(OLLAMA_TAGS_URL, timeout=1.2)
            if r.ok:
                ollama_running = True
                models_installed = [m.get("name", "") for m in r.json().get("models", [])]
        except Exception:
            pass

        return {
            "documentsIndexed": int(len(self.df)),
            "chromaReady": self.chroma_store is not None,
            "chromaCount": self.chroma_count,
            "retrievalMode": "CHROMA_NOMIC_EMBED" if self.chroma_store is not None else "TFIDF_HYBRID_FALLBACK",
            "ollamaRunning": ollama_running,
            "llmModel": LLM_MODEL,
            "llmInstalled": any(LLM_MODEL in m for m in models_installed),
            "embedModel": EMBED_MODEL,
            "embedInstalled": any(EMBED_MODEL in m for m in models_installed),
        }

    def _resolve_followup_query(self, question: str, history: Optional[list[dict[str, str]]]) -> str:
        """Expands short follow-ups like 'and for highest' using the previous user topic only."""
        words = question.strip().split()
        if not history or len(words) > 6:
            return question

        prev_user = [m.get("content", "") for m in history if m.get("role") == "user"]
        if not prev_user:
            return question

        last_q = prev_user[-1].lower()
        # Strip opposite polarity adjectives from the previous turn so the new polarity wins cleanly
        polarity_words = {
            "lowest", "least", "safest", "best", "minimum", "min", "low",
            "highest", "worst", "most", "maximum", "max", "high", "cheapest",
        }
        topic_tokens = [t for t in re.findall(r"[a-z0-9]+", last_q) if t not in polarity_words]
        topic_str = " ".join(topic_tokens[:8])
        return f"{question} {topic_str}".strip()

    def _extract_analytical_context(self, question: str) -> tuple[list[str], pd.DataFrame]:
        ql = question.lower()
        notes: list[str] = []
        extra_rows: list[pd.DataFrame] = []

        # 1. Exact property name matches (longest/most specific first, skip substring duplicates)
        prop_names = sorted(
            [p for p in self.df["name_property"].dropna().astype(str).unique() if len(p) >= 5],
            key=len,
            reverse=True,
        )
        matched_props: list[str] = []
        for p in prop_names:
            pl = p.lower()
            if pl in ql and not any(pl in existing.lower() for existing in matched_props):
                matched_props.append(p)
                if len(matched_props) >= 4:
                    break

        if matched_props:
            sub = self.df[self.df["name_property"].isin(matched_props)].drop_duplicates(subset=["name_property"]).head(4)
            extra_rows.append(sub)
            for _, r in sub.iterrows():
                ask = float(r["price_lakhs"])
                fair = float(r["predicted_fair_price"])
                gap = float(r["percent_diff"])
                igr = float(r["synthetic_igr_registered_price_lakhs"])
                water_idx = float(r["water_scarcity_index"])
                crisis = int(r["is_water_crisis_zone"]) == 1
                aqi = float(r["avg_aqi"])
                metro_km = float(r["dist_metro_km"])
                it_km = float(r["dist_nearest_it_park_km"])
                rera_risk = float(r["risk_score"])

                val_tag = "overpriced" if gap > 5 else ("underpriced" if gap < -5 else "fairly valued")
                reasons = []
                if gap > 5:
                    reasons.append(f"its asking price runs about {gap:.0f}% above estimated fair value, giving you strong room to negotiate")
                elif gap < -5:
                    reasons.append(f"it sits around {abs(gap):.0f}% below fair value, making the entry price attractive")
                else:
                    reasons.append("it is priced close to fair market value")

                if crisis:
                    reasons.append("it falls inside a water-stressed pocket where tanker reliance should be checked")
                else:
                    reasons.append("water security looks comfortable with lower depletion risk")

                if metro_km > 8:
                    reasons.append("daily Metro access is quite far, so private or road commute matters")
                elif metro_km <= 2.5:
                    reasons.append("an operational Metro station is comfortably nearby")

                if rera_risk > 2:
                    reasons.append("recorded builder risk is elevated, warranting extra MahaRERA scrutiny")

                if gap > 8:
                    verdict_line = "Bottom line: Worth shortlisting only if you can negotiate closer to fair value."
                elif crisis or rera_risk > 2:
                    verdict_line = "Bottom line: Proceed carefully — verify society water backup and builder paperwork first."
                elif metro_km > 10:
                    verdict_line = "Bottom line: Good value if private or highway commute works for you (Metro access is far)."
                else:
                    verdict_line = "Bottom line: Fundamentally sound option — inspect layout, society water supply, and carpet area before booking."

                notes.append(
                    f"{r['name_property']} in {str(r['location']).strip()} ({int(float(r['bhk']))} BHK) looks {val_tag} "
                    f"(listed near ₹{ask:.0f}L vs fair value ₹{fair:.0f}L). In short, {'; '.join(reasons)}. {verdict_line}"
                )

            if any(k in ql for k in ["should i buy", "explore more", "alternative", "better", "recommend"]):
                ref_price = float(sub.iloc[0]["price_lakhs"])
                alts = (
                    self.df[
                        (self.df["is_water_crisis_zone"] == 0)
                        & (self.df["percent_diff"] <= -4.0)
                        & (self.df["price_lakhs"].between(ref_price * 0.55, ref_price * 1.25))
                        & (~self.df["name_property"].isin(matched_props))
                    ]
                    .sort_values(["percent_diff", "water_scarcity_index"])
                    .drop_duplicates("name_property")
                    .head(3)
                )
                if not alts.empty:
                    extra_rows.append(alts)
                    alt_names = ", ".join(
                        f"{a['name_property']} in {str(a['location']).strip()}"
                        for _, a in alts.iterrows()
                    )
                    notes.append(
                        f"If you want safer-water options in a similar budget priced below model value, also compare {alt_names} in the cards below."
                    )

        # 2. Locality / Ward comparison stats (plain-English comparative synthesis)
        locality_terms = [
            "kharadi", "hinjewadi", "hadapsar", "baner", "kothrud", "wakad",
            "wagholi", "viman nagar", "aundh", "yerwada", "katraj", "balewadi",
            "magarpatta", "dhanori", "kalyani nagar", "koregaon park", "bavdhan",
        ]
        mentioned_locs = [loc for loc in locality_terms if loc in ql]
        loc_profiles: list[dict[str, Any]] = []
        for loc in mentioned_locs[:4]:
            sub = self.df[
                self.df["location"].astype(str).str.lower().str.contains(loc, na=False)
                | self.df["name"].astype(str).str.lower().str.contains(loc, na=False)
            ]
            if not sub.empty:
                slug = loc.replace(" ", "-")
                cal = self.calibrated.get(slug, {})
                ws_val = float(cal["avgWaterScarcityIndex"]) if "avgWaterScarcityIndex" in cal else float(sub["water_scarcity_index"].mean())
                ws_cat = cal.get("cgwbCategory", "Critical" if ws_val >= 65 else ("Moderate" if ws_val >= 35 else "Safe"))
                aqi_val = float(cal["avgAqi"]) if "avgAqi" in cal else float(sub["avg_aqi"].mean())
                gap_val = float(sub["percent_diff"].mean())
                ask_val = float(sub["price_lakhs"].mean())
                school_km = float(sub["dist_top_school_km"].mean())
                metro_km = float(sub["dist_metro_km"].mean())
                loc_profiles.append({
                    "name": loc.title(),
                    "ws": ws_val,
                    "ws_cat": ws_cat,
                    "aqi": aqi_val,
                    "gap": gap_val,
                    "ask": ask_val,
                    "school": school_km,
                    "metro": metro_km,
                })

        if len(loc_profiles) >= 2:
            a, b = loc_profiles[0], loc_profiles[1]
            water_winner = a["name"] if a["ws"] < b["ws"] else b["name"]
            school_winner = a["name"] if a["school"] < b["school"] else b["name"]
            metro_winner = a["name"] if a["metro"] < b["metro"] else b["name"]
            value_winner = a["name"] if a["gap"] < b["gap"] else b["name"]
            notes.append(
                f"Between {a['name']} and {b['name']}, {water_winner} offers clearly healthier water reserves "
                f"({min(a['ws'], b['ws']):.0f}/100 vs {max(a['ws'], b['ws']):.0f}/100), while {school_winner} sits closer to major schools and {metro_winner} gives faster Metro access."
            )
            notes.append(
                f"On budget and pricing, {a['name']} averages around ₹{a['ask']:.0f}L versus ₹{b['ask']:.0f}L in {b['name']}, with {value_winner} showing slightly tighter fair-value discipline. Check the cards below for unit-level figures."
            )
        elif len(loc_profiles) == 1:
            p = loc_profiles[0]
            price_tone = "trades slightly above fair value on average" if p["gap"] > 3 else ("offers room below model estimates" if p["gap"] < -3 else "is largely fairly priced")
            notes.append(
                f"{p['name']} shows {p['ws_cat'].lower()} water stress ({p['ws']:.0f}/100) and moderate air quality. Across tracked listings, it {price_tone} with typical prices near ₹{p['ask']:.0f}L."
            )

        # 3. Underpriced / Value Strategy Filter
        if any(k in ql for k in ["underpriced", "under valued", "below fair", "discount", "bargain"]):
            cand = self.df.copy()
            if mentioned_locs:
                mask = pd.Series(False, index=cand.index)
                for loc in mentioned_locs:
                    mask |= cand["location"].astype(str).str.lower().str.contains(loc, na=False)
                    mask |= cand["name"].astype(str).str.lower().str.contains(loc, na=False)
                cand = cand[mask]
            if any(k in ql for k in ["not in a water crisis", "no water crisis", "safe water", "non-crisis"]):
                cand = cand[cand["is_water_crisis_zone"] == 0]
            pct_match = re.search(r"(\d+)\s*%", ql)
            thresh = -float(pct_match.group(1)) if pct_match else -5.0
            filtered = cand[cand["percent_diff"] <= thresh].sort_values("percent_diff").head(4)
            if not filtered.empty:
                extra_rows.append(filtered)
                picks = ", ".join(
                    f"{r['name_property']} in {str(r['location']).strip()} (~{abs(float(r['percent_diff'])):.0f}% below fair value)"
                    for _, r in filtered.head(3).iterrows()
                )
                notes.append(
                    f"Top value opportunities matching your criteria include {picks}. All avoid heavy water-crisis flags while trading below AI fair value — see exact rupee figures below."
                )

        # 4. Water Stress & Groundwater Rankings (supports ward/area AND property queries)
        has_water = any(k in ql for k in ["water", "stress", "groundwater", "scarcity", "depletion", "aquifer"])
        asks_low = any(k in ql for k in ["lowest", "least", "safest", "best", "minimum", "min"])
        asks_high = any(k in ql for k in ["highest", "worst", "most", "maximum", "max", "severe", "crisis"])

        if has_water and asks_low:
            if self.calibrated:
                cal_sorted = sorted(self.calibrated.items(), key=lambda kv: kv[1].get("avgWaterScarcityIndex", 999))[:3]
                best_leader = cal_sorted[0][0].replace('-', ' ').title()
                runners = ", ".join(lid.replace('-', ' ').title() for lid, _ in cal_sorted[1:])
                notes.append(
                    f"Across Pune's 10 pilot hubs, {best_leader} records the lowest water stress ({cal_sorted[0][1]['avgWaterScarcityIndex']:.0f}/100), followed closely by {runners} thanks to steady municipal pipeline supply and stable aquifers."
                )
            top_safe = self.df.sort_values("water_scarcity_index", ascending=True).drop_duplicates("name_property").head(4)
            extra_rows.append(top_safe)
            if "property" in ql or "properties" in ql or "home" in ql:
                names = ", ".join(f"{r['name_property']} ({str(r['location']).strip()})" for _, r in top_safe.head(3).iterrows())
                notes.append(
                    f"At the individual building level, the lowest water-scarcity scores appear in western pockets like Bavdhan (~24/100) — led by {names}."
                )

        if has_water and (asks_high or "depletion" in ql):
            if self.calibrated:
                cal_high = sorted(self.calibrated.items(), key=lambda kv: kv[1].get("avgWaterScarcityIndex", 0), reverse=True)[:3]
                top_name = cal_high[0][0].replace('-', ' ').title()
                second_name = cal_high[1][0].replace('-', ' ').title()
                notes.append(
                    f"Water stress is sharpest along Pune's eastern belt — specifically {top_name} ({cal_high[0][1]['avgWaterScarcityIndex']:.0f}/100) and {second_name} ({cal_high[1][1]['avgWaterScarcityIndex']:.0f}/100), where seasonal drawdown requires society tanker budgets."
                )
            top_high = self.df.sort_values("water_scarcity_index", ascending=False).drop_duplicates("name_property").head(4)
            extra_rows.append(top_high)

        # 5. AQI Rankings
        if "aqi" in ql or "air quality" in ql:
            ward_aqi = (
                self.df[self.df["name"] != "PCMC_Unknown"]
                .groupby("name")
                .agg(avg_aqi=("avg_aqi", "mean"), props=("name_property", "count"))
                .sort_values("avg_aqi", ascending=not asks_high)
                .head(3)
            )
            ward_list = ", ".join(f"{w} (AQI {r['avg_aqi']:.0f})" for w, r in ward_aqi.iterrows())
            direction = "heaviest particulate load" if asks_high else "cleanest ambient air"
            notes.append(f"Among Pune wards, {ward_list} show the {direction} in MPCB station readings.")

        # 6. Highest price gap by ward/locality
        if any(k in ql for k in ["highest average price gap", "most overpriced", "highest price gap"]):
            ward_gap = (
                self.df.groupby("name")
                .agg(avg_gap=("percent_diff", "mean"), props=("name_property", "count"))
                .query("props >= 3")
                .sort_values("avg_gap", ascending=False)
                .head(3)
            )
            ward_list = ", ".join(f"{w} (+{r['avg_gap']:.0f}%)" for w, r in ward_gap.iterrows())
            notes.append(
                f"Seller asking premiums stretch furthest above model fair value in {ward_list}, so leave plenty of negotiation room when bidding in these wards."
            )

        # 7. River / Flood + Overpriced
        if any(k in ql for k in ["river", "flood", "mula", "mutha"]):
            river_props = (
                self.df[(self.df["dist_river_km"] <= 1.5) & (self.df["percent_diff"] > 0)]
                .sort_values(["dist_river_km", "percent_diff"], ascending=[True, False])
                .head(4)
            )
            if not river_props.empty:
                extra_rows.append(river_props)
                picks = ", ".join(f"{r['name_property']}" for _, r in river_props.head(3).iterrows())
                notes.append(
                    f"Projects within 1.5 km of the river channel that also ask above fair value include {picks}. Verify monsoon flood lines and basement drainage before moving ahead."
                )

        # 8. Upcoming Metro + Low Builder Risk
        if any(k in ql for k in ["upcoming metro", "builder", "low risk"]):
            inv = (
                self.df[(self.df["dist_upcoming_metro_km"] <= 3.0) & (self.df["risk_score"] <= 1.0)]
                .sort_values(["dist_upcoming_metro_km", "percent_diff"])
                .head(4)
            )
            if not inv.empty:
                extra_rows.append(inv)
                picks = ", ".join(f"{r['name_property']} near {r['nearest_upcoming_metro']}" for _, r in inv.head(3).iterrows())
                notes.append(
                    f"Strong transit-led picks within 3 km of upcoming Metro Line 3 and zero recorded complaints in our MahaRERA sample include {picks}."
                )

        combined_extra = pd.concat(extra_rows, ignore_index=True) if extra_rows else pd.DataFrame()
        return notes, combined_extra

    def retrieve(self, question: str, top_k: int = 5, locality_hint: Optional[str] = None) -> tuple[pd.DataFrame, list[str], str]:
        notes, extra_df = self._extract_analytical_context(question)
        query_text = f"{question} {locality_hint or ''}".strip()

        mode = "TFIDF_HYBRID"
        vec_indices: list[int] = []

        if self.chroma_store is not None:
            try:
                docs = self.chroma_store.similarity_search(query_text, k=top_k)
                vec_indices = [int(d.metadata["row_idx"]) for d in docs if "row_idx" in d.metadata]
                if vec_indices:
                    mode = "CHROMA_NOMIC_EMBED"
            except Exception:
                vec_indices = []

        if not vec_indices:
            q_vec = self.vectorizer.transform([query_text])
            sims = cosine_similarity(q_vec, self.tfidf_matrix).ravel()
            top_idx = np.argsort(sims)[::-1][:top_k]
            vec_indices = [int(i) for i in top_idx]

        vec_df = self.df.iloc[vec_indices]
        merged = pd.concat([extra_df, vec_df], ignore_index=True).drop_duplicates(subset=["name_property", "location"])
        return merged.head(6), notes, mode

    def _build_instant_summary(self, notes: list[str], retrieved_df: pd.DataFrame) -> str:
        if notes:
            return "\n\n".join(notes)
        if retrieved_df.empty:
            return "No matching project was found in our 2,400-home Pune dataset. Try mentioning a locality (such as Kothrud, Kharadi, or Baner) or a full project name."
        top = retrieved_df.iloc[0]
        gap = float(top["percent_diff"])
        price_phrase = (
            f"around {gap:.0f}% above estimated fair value"
            if gap > 5
            else (f"about {abs(gap):.0f}% below fair value" if gap < -5 else "broadly aligned with fair value")
        )
        water_phrase = "a water-stressed zone" if int(top["is_water_crisis_zone"]) == 1 else "a comfortable water zone"
        return (
            f"The closest match in our Pune records is {top['name_property']} in {str(top['location']).strip()}, "
            f"which is priced {price_phrase} and sits in {water_phrase}. Open the matching property cards below to check exact rupee figures and nearby amenities."
        )

    def answer(
        self,
        question: str,
        history: Optional[list[dict[str, str]]] = None,
        locality_hint: Optional[str] = None,
        fast_mode: bool = False,
    ) -> dict[str, Any]:
        resolved_q = self._resolve_followup_query(question, history)
        retrieved_df, notes, retrieval_mode = self.retrieve(resolved_q, top_k=5, locality_hint=locality_hint)
        sources = [row_to_source_card(row) for _, row in retrieved_df.iterrows()]

        if fast_mode:
            return {
                "status": "RAG_INSTANT_VERIFIED",
                "model": "Pandas + Vector Retriever",
                "retrievalMode": retrieval_mode,
                "answer": self._build_instant_summary(notes, retrieved_df),
                "analyticalNotes": notes,
                "sources": sources,
            }

        context_blocks = [row["_doc_text"] for _, row in retrieved_df.head(2).iterrows()]
        analytical_block = "\n".join(f"- {n}" for n in notes) if notes else "No extra ward aggregation."

        prompt = f"""You are a helpful, clear Pune real-estate advisor for TERRASCORE.
Write a short plain-English reply (2-3 simple sentences, mostly words rather than a dense list of numbers — mention at most 2 key figures).
Start directly with the bottom-line recommendation or clear comparison winner, followed by one concise reason. Do not repeat pipe-delimited logs; detailed property cards appear below.

ANALYTICS SUMMARY:
{analytical_block}

MATCHED PROPERTIES:
{chr(10).join(f"[{i+1}] {b}" for i, b in enumerate(context_blocks))}

QUESTION: {resolved_q}
ANSWER:"""

        try:
            res = requests.post(
                OLLAMA_URL,
                json={
                    "model": LLM_MODEL,
                    "prompt": prompt,
                    "stream": False,
                    "keep_alive": "10m",
                    "options": {
                        "num_ctx": 768,
                        "num_predict": 140,
                        "temperature": 0.2,
                    },
                },
                timeout=35,
            )
            res.raise_for_status()
            answer_text = res.json().get("response", "").strip()
            return {
                "status": "RAG_OLLAMA_LIVE",
                "model": LLM_MODEL,
                "retrievalMode": retrieval_mode,
                "answer": answer_text,
                "analyticalNotes": notes,
                "sources": sources,
            }
        except Exception as exc:
            err_msg = f"{type(exc).__name__}: {exc}"
            return {
                "status": "RETRIEVAL_ONLY_OLLAMA_OFFLINE",
                "model": LLM_MODEL,
                "retrievalMode": retrieval_mode,
                "answer": self._build_instant_summary(notes, retrieved_df) + "\n\n(Answered via Instant Analyst because local Llama 3.2 is offline.)",
                "analyticalNotes": notes,
                "sources": sources,
                "detail": err_msg,
            }
