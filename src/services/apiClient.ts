import { PUNE_PILOT_LOCALITIES } from '../data/puneLocalities';
import { simulatePropertyValuation } from './valuationHelper';
import type {
  BackendHealth,
  BackendLocalitySummary,
  DataIntegrityStatus,
  InvestmentBriefData,
  OllamaRationaleResponse,
  PuneLocality,
  PunePropertyItem,
  RagChatResponse,
  RagStatusResponse,
  ValuationRequest,
  ValuationResponse,
} from '../types/terrascore';

const CONFIGURED_API = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '');
const IS_REMOTE_API = Boolean(CONFIGURED_API && !/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(CONFIGURED_API));

export const API_BASE_URL =
  CONFIGURED_API || (import.meta.env.DEV ? '/backend' : 'http://127.0.0.1:8000');

export interface ApiEnvelope<T> {
  data: T;
  status: DataIntegrityStatus;
  endpoint: string;
  latencyMs: number;
}

async function fetchWithTimeout<T>(
  baseUrl: string,
  path: string,
  options?: RequestInit,
  timeoutMs = 4500
): Promise<{ ok: true; data: T } | { ok: false; timedOut: boolean }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      ...options,
    });
    if (!res.ok) return { ok: false, timedOut: false };
    return { ok: true, data: (await res.json()) as T };
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === 'AbortError';
    return { ok: false, timedOut };
  } finally {
    window.clearTimeout(timer);
  }
}

async function tryBackendFetch<T>(
  path: string,
  options?: RequestInit,
  timeoutMs = 4500
): Promise<T | null> {
  const effectiveTimeout = IS_REMOTE_API ? Math.max(timeoutMs, 35000) : timeoutMs;
  const primary = await fetchWithTimeout<T>(API_BASE_URL, path, options, effectiveTimeout);
  if (primary.ok) return primary.data;
  if (!primary.timedOut && API_BASE_URL === '/backend') {
    const secondary = await fetchWithTimeout<T>('http://127.0.0.1:8000', path, options, timeoutMs);
    if (secondary.ok) return secondary.data;
  }
  return null;
}

export const terrascoreApi = {
  getBaseUrl(): string {
    return API_BASE_URL === '/backend' ? 'http://127.0.0.1:8000 (Vite Proxy)' : API_BASE_URL;
  },

  async fetchHealth(): Promise<BackendHealth | null> {
    return tryBackendFetch<BackendHealth>('/health', undefined, 4500);
  },

  async fetchLocalitiesSummary(): Promise<Record<string, BackendLocalitySummary> | null> {
    const res = await tryBackendFetch<{ localities: Record<string, BackendLocalitySummary> }>(
      '/v1/localities-summary',
      undefined,
      6000
    );
    return res?.localities ?? null;
  },

  async fetchWardsGeoJson(): Promise<GeoJSON.FeatureCollection | null> {
    return tryBackendFetch<GeoJSON.FeatureCollection>('/v1/wards-geojson', undefined, 6000);
  },

  async fetchProperties(
    localityId?: string,
    q?: string,
    limit = 80
  ): Promise<{ count: number; items: PunePropertyItem[] } | null> {
    const params = new URLSearchParams();
    if (localityId) params.set('locality', localityId);
    if (q) params.set('q', q);
    params.set('limit', String(limit));
    return tryBackendFetch<{ count: number; items: PunePropertyItem[] }>(
      `/v1/properties?${params.toString()}`,
      undefined,
      5000
    );
  },

  async fetchValuation(
    req: ValuationRequest,
    simulateError = false
  ): Promise<ApiEnvelope<ValuationResponse>> {
    const t0 = performance.now();
    if (simulateError) {
      throw new Error('Simulated /v1/valuation error: XGBoost model artifact unavailable.');
    }
    const remote = await tryBackendFetch<ValuationResponse>(
      '/v1/valuation',
      {
        method: 'POST',
        body: JSON.stringify(req),
      },
      4500
    );
    if (remote) {
      return {
        data: remote,
        status: 'LIVE_API',
        endpoint: `${API_BASE_URL}/v1/valuation (Live xgb_model.joblib)`,
        latencyMs: Math.round(performance.now() - t0),
      };
    }
    const locality =
      PUNE_PILOT_LOCALITIES.find((l) => l.id === req.localityId) ?? PUNE_PILOT_LOCALITIES[0];
    return {
      data: simulatePropertyValuation(locality, req),
      status: 'SIMULATED_MODEL',
      endpoint: '/v1/valuation (Client Demo Fallback)',
      latencyMs: Math.round(performance.now() - t0),
    };
  },

  async fetchRationale(
    localityId: string,
    simulateError = false,
    hydratedLocalities: PuneLocality[] = PUNE_PILOT_LOCALITIES,
    propertyName?: string
  ): Promise<ApiEnvelope<InvestmentBriefData>> {
    const t0 = performance.now();
    if (simulateError) {
      throw new Error('Simulated /v1/rationale unavailable: LLM synthesis service not connected.');
    }
    const qs = propertyName ? `?property_name=${encodeURIComponent(propertyName)}` : '';
    const remote = await tryBackendFetch<{ status: string; source: string; brief: InvestmentBriefData }>(
      `/v1/rationale/${encodeURIComponent(localityId)}${qs}`,
      undefined,
      4500
    );
    if (remote?.brief) {
      return {
        data: remote.brief,
        status: 'LIVE_API',
        endpoint: `${API_BASE_URL}/v1/rationale/${localityId} (${remote.source})`,
        latencyMs: Math.round(performance.now() - t0),
      };
    }
    const locality =
      hydratedLocalities.find((l) => l.id === localityId) ?? hydratedLocalities[0];
    return {
      data: locality.brief,
      status: locality.dataStatus,
      endpoint:
        locality.dataStatus === 'LIVE_API'
          ? `${API_BASE_URL}/v1/localities-summary (Dataset Brief)`
          : '/v1/rationale (Structured Demo Brief)',
      latencyMs: Math.round(performance.now() - t0),
    };
  },

  async fetchOllamaAudit(
    localityId: string,
    propertyName?: string,
    intent: 'Homebuyer' | 'Investor' = 'Investor'
  ): Promise<OllamaRationaleResponse> {
    const remote = await tryBackendFetch<OllamaRationaleResponse>(
      '/v1/rationale-llm',
      {
        method: 'POST',
        body: JSON.stringify({ localityId, propertyName, intent }),
      },
      95000
    );
    if (remote) return remote;
    // Check if FastAPI itself is up (meaning the LLM call timed out on CPU rather than backend being offline)
    const health = await this.fetchHealth();
    return {
      status: 'OLLAMA_UNAVAILABLE',
      model: 'llama3.2:1b',
      subject: localityId,
      audit: null,
      detail: health
        ? 'FastAPI is online, but Ollama (llama3.2:1b) timed out (>95s) or failed to respond. Make sure `ollama serve` is running and retry.'
        : 'FastAPI backend (Pune_Project/main.py) is offline. Start `uvicorn main:app --reload --port 8000` and `ollama serve` to run live LLM audits.',
    };
  },

  async fetchRagStatus(): Promise<RagStatusResponse | null> {
    return tryBackendFetch<RagStatusResponse>('/v1/rag/status', undefined, 4500);
  },

  async askRagChat(
    question: string,
    history: { role: string; content: string }[],
    localityId?: string,
    fastMode = false
  ): Promise<RagChatResponse> {
    const remote = await tryBackendFetch<RagChatResponse>(
      '/v1/rag/chat',
      {
        method: 'POST',
        body: JSON.stringify({ question, history, localityId, fastMode }),
      },
      fastMode ? 8000 : 42000
    );
    if (remote) return remote;
    return {
      status: 'BACKEND_OFFLINE',
      model: 'llama3.2:1b',
      retrievalMode: 'OFFLINE',
      answer:
        `Cannot reach the Pune_Project FastAPI RAG endpoint at ${this.getBaseUrl()}. If hosted on a free cloud tier, wait ~30 seconds for wake-up and retry (or start \`uvicorn main:app --reload --port 8000\` locally).`,
      analyticalNotes: [],
      sources: [],
    };
  },
};
