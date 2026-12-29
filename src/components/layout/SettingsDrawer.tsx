import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Database, Map, RotateCcw, Server, ShieldAlert, X } from 'lucide-react';
import type { BackendHealth } from '../../types/terrascore';
import { API_BASE_URL } from '../../services/apiClient';
import { HAS_MAPBOX_TOKEN } from '../../services/mapConfig';
import { DataBadge } from '../ui/DataBadge';
import { Button } from '../ui/Button';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  simulateApiError: boolean;
  onToggleSimulateError: () => void;
  onReplayIntro: () => void;
  backendHealth: BackendHealth | null;
  onRetryBackend: () => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  onClose,
  simulateApiError,
  onToggleSimulateError,
  onReplayIntro,
  backendHealth,
  onRetryBackend,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-deep-ink/25 backdrop-blur-[1px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Platform settings and telemetry status"
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md bg-[#FAFAF7] border-l border-deep-ink/15 shadow-panel p-6 overflow-y-auto flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between border-b border-hairline pb-4">
                <div>
                  <span className="eyebrow-label">PLATFORM CONFIGURATION</span>
                  <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                    DATA & ENGINE STATUS
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close settings drawer"
                  className="p-2 border border-hairline hover:border-deep-ink/30 text-deep-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-5 mt-6">
                {/* Backend API Status */}
                <div className="border border-hairline bg-soft-white p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-deep-ink">
                      <Server className="w-4 h-4 text-forest-green" />
                      Pune_Project FastAPI Backend
                    </span>
                    <DataBadge
                      status={backendHealth ? 'LIVE_API' : 'DEMO_DATASET'}
                      label={backendHealth ? 'CONNECTED' : 'OFFLINE · DEMO'}
                    />
                  </div>
                  <p className="text-xs text-deep-ink/70 leading-relaxed">
                    {backendHealth
                      ? `Connected to ${API_BASE_URL} · ${backendHealth.properties_count.toLocaleString()} properties across ${backendHealth.wards_count} wards · XGBoost model ${backendHealth.model_loaded ? 'loaded' : 'unavailable'}.`
                      : `Target ${API_BASE_URL} is unreachable. Start FastAPI in Pune_Project with \`uvicorn main:app --reload\`, or explore in DEMO DATA mode.`}
                  </p>
                  {!backendHealth && (
                    <div className="mt-3">
                      <Button variant="secondary" size="sm" onClick={onRetryBackend}>
                        Reconnect Backend
                      </Button>
                    </div>
                  )}
                </div>

                {/* Map Provider Status */}
                <div className="border border-hairline bg-soft-white p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-deep-ink">
                      <Map className="w-4 h-4 text-dusty-blue" />
                      Mapping & 3D Terrain Engine
                    </span>
                    <DataBadge
                      status="ILLUSTRATIVE"
                      label={HAS_MAPBOX_TOKEN ? 'MAPBOX GL' : 'MAPLIBRE GL'}
                    />
                  </div>
                  <p className="text-xs text-deep-ink/70 leading-relaxed">
                    {HAS_MAPBOX_TOKEN
                      ? 'Using VITE_MAPBOX_TOKEN for Mapbox basemaps and Terrain-RGB DEM.'
                      : 'Running MapLibre GL JS with CARTO Positron 2D, Esri World Imagery Satellite, and AWS Terrarium 3D DEM.'}
                  </p>
                </div>

                {/* Error & Unavailable State Tester */}
                <div className="border border-hairline bg-soft-white p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-deep-ink">
                      <ShieldAlert className="w-4 h-4 text-soft-ochre" />
                      Simulate API Unavailable State
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={simulateApiError}
                      onClick={onToggleSimulateError}
                      className={`px-2.5 py-1 text-[10px] font-mono uppercase border transition-colors ${
                        simulateApiError
                          ? 'bg-muted-coral text-white border-muted-coral'
                          : 'bg-[#FAFAF7] text-deep-ink border-hairline'
                      }`}
                    >
                      {simulateApiError ? 'ENABLED' : 'OFF'}
                    </button>
                  </div>
                  <p className="text-xs text-deep-ink/70 leading-relaxed">
                    Test how Valuation and AI Rationale modules handle disconnected FastAPI endpoints gracefully.
                  </p>
                </div>

                {/* Cinematic Intro Control */}
                <div className="border border-hairline bg-soft-white p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-deep-ink">
                      <Database className="w-4 h-4 text-forest-green" />
                      Opening Sequence
                    </span>
                  </div>
                  <p className="text-xs text-deep-ink/70 mb-3 leading-relaxed">
                    Returning visitors skip the India-to-Pune intro automatically. Replay the geographic camera flight anytime.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onReplayIntro();
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <RotateCcw className="w-3.5 h-3.5" />
                      Replay India → Pune Intro
                    </span>
                  </Button>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-hairline text-[11px] font-mono text-deep-ink/55">
              TERRASCORE FRONTEND · PUNE PILOT v0.1 · HONEST DATA INTEGRITY MODE
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
