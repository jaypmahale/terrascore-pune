import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PUNE_PILOT_LOCALITIES } from './data/puneLocalities';
import { useIntroState } from './hooks/useIntroState';
import { terrascoreApi } from './services/apiClient';
import { hydrateLocalitiesFromBackend } from './services/localityHydrator';
import type {
  AppSectionId,
  BackendHealth,
  PuneLocality,
  PunePropertyItem,
} from './types/terrascore';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { SettingsDrawer } from './components/layout/SettingsDrawer';
import { GeoSkeleton } from './components/ui/Skeleton';
import { SectionHeading } from './components/ui/SectionHeading';
import { CinematicIntro } from './components/intro/CinematicIntro';
import { CityOverview } from './components/dashboard/CityOverview';
import { TerrascoreChatbot } from './components/chat/TerrascoreChatbot';

// Code-split analytical modules for crisp initial load performance
const MapExplorer = lazy(() =>
  import('./components/maps/MapExplorer').then((m) => ({ default: m.MapExplorer }))
);
const LocalityReport = lazy(() =>
  import('./components/intelligence/LocalityReport').then((m) => ({ default: m.LocalityReport }))
);
const AreaComparison = lazy(() =>
  import('./components/comparison/AreaComparison').then((m) => ({ default: m.AreaComparison }))
);
const WaterIntelligence = lazy(() =>
  import('./components/intelligence/WaterIntelligence').then((m) => ({
    default: m.WaterIntelligence,
  }))
);
const PriceValuation = lazy(() =>
  import('./components/valuation/PriceValuation').then((m) => ({ default: m.PriceValuation }))
);
const FutureOutlook = lazy(() =>
  import('./components/forecasting/FutureOutlook').then((m) => ({ default: m.FutureOutlook }))
);
const AIInvestmentReport = lazy(() =>
  import('./components/reports/AIInvestmentReport').then((m) => ({ default: m.AIInvestmentReport }))
);

export function App() {
  const { stage, setStage, completeIntro, replayIntro } = useIntroState();
  const [activeSection, setActiveSection] = useState<AppSectionId>('overview');
  const [selectedLocalityId, setSelectedLocalityId] = useState<string>('kothrud');
  const [recentIds, setRecentIds] = useState<string[]>(['kothrud']);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [simulateApiError, setSimulateApiError] = useState(false);

  const [backendHealth, setBackendHealth] = useState<BackendHealth | null>(null);
  const [localities, setLocalities] = useState<PuneLocality[]>(PUNE_PILOT_LOCALITIES);
  const [wardsGeoJson, setWardsGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [liveProperties, setLiveProperties] = useState<PunePropertyItem[]>([]);

  const bootstrapBackend = useCallback(async () => {
    const health = await terrascoreApi.fetchHealth();
    setBackendHealth(health);
    if (!health) {
      setLocalities(PUNE_PILOT_LOCALITIES);
      return;
    }

    const [summaries, wardsGj] = await Promise.all([
      terrascoreApi.fetchLocalitiesSummary(),
      terrascoreApi.fetchWardsGeoJson(),
    ]);

    if (summaries) {
      setLocalities(hydrateLocalitiesFromBackend(PUNE_PILOT_LOCALITIES, summaries));
    }
    if (wardsGj) {
      setWardsGeoJson(wardsGj);
    }
  }, []);

  useEffect(() => {
    bootstrapBackend();
  }, [bootstrapBackend]);

  // Fetch matching real properties from Pune_Project whenever locality changes
  useEffect(() => {
    if (!backendHealth) {
      setLiveProperties([]);
      return;
    }
    let cancelled = false;
    terrascoreApi.fetchProperties(selectedLocalityId, undefined, 250).then((res) => {
      if (!cancelled && res) {
        setLiveProperties(res.items);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedLocalityId, backendHealth]);

  const selectedLocality = useMemo(
    () => localities.find((l) => l.id === selectedLocalityId) ?? localities[0],
    [localities, selectedLocalityId]
  );

  const handleSelectLocality = (id: string) => {
    setSelectedLocalityId(id);
    setRecentIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 5));
  };

  const handleNavigate = (section: AppSectionId) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleIntroComplete = (locId?: string, targetSection: AppSectionId = 'overview') => {
    if (locId) {
      handleSelectLocality(locId);
    }
    setActiveSection(targetSection);
    completeIntro();
    window.scrollTo({ top: 0 });
  };

  if (stage !== 'dashboard') {
    return (
      <CinematicIntro
        stage={stage}
        setStage={setStage}
        localities={localities}
        onComplete={handleIntroComplete}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-soft-white text-deep-ink">
      <Navbar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        localities={localities}
        selectedLocalityId={selectedLocalityId}
        onSelectLocality={handleSelectLocality}
        onOpenSettings={() => setSettingsOpen(true)}
        onReplayIntro={replayIntro}
        backendHealth={backendHealth}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeSection === 'overview' && (
              <CityOverview
                localities={localities}
                selectedLocality={selectedLocality}
                recentIds={recentIds}
                onSelectLocality={handleSelectLocality}
                onNavigate={handleNavigate}
                wardsGeoJson={wardsGeoJson}
                liveProperties={liveProperties}
              />
            )}

            {activeSection === 'explore' && (
              <div className="space-y-6">
                <SectionHeading
                  eyebrow="FULL-BASIN SPATIAL WORKSPACE · 2D / SATELLITE / 3D TERRAIN"
                  title="INTERACTIVE MAP EXPLORER"
                  accentWord="EXPLORER"
                  asideNote="Switch between 2D cartography, satellite imagery, and AWS Terrarium 3D elevation terrain. Toggle 3D urban building footprints, PMC ward polygons, or real property markers."
                />

                <div className="flex flex-wrap gap-1.5">
                  {localities.map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => handleSelectLocality(loc.id)}
                      className={`px-3 py-1.5 text-xs font-semibold border transition-colors rounded-[2px] ${
                        loc.id === selectedLocalityId
                          ? 'bg-forest-green text-white border-forest-green'
                          : 'bg-[#FAFAF7] text-deep-ink border-hairline hover:border-deep-ink/30'
                      }`}
                    >
                      {loc.name} · {loc.investmentSafetyIndex}
                    </button>
                  ))}
                </div>

                <Suspense fallback={<GeoSkeleton label="Initializing MapLibre GL spatial explorer..." />}>
                  <MapExplorer
                    localities={localities}
                    selectedLocalityId={selectedLocalityId}
                    onSelectLocality={handleSelectLocality}
                    onOpenReport={() => handleNavigate('location')}
                    heightClass="h-[580px] lg:h-[680px]"
                    initialOverlay="water_stress"
                    wardsGeoJson={wardsGeoJson}
                    liveProperties={liveProperties}
                  />
                </Suspense>
              </div>
            )}

            {activeSection === 'location' && (
              <Suspense fallback={<GeoSkeleton label="Loading Locality Intelligence Report..." />}>
                <LocalityReport
                  locality={selectedLocality}
                  allLocalities={localities}
                  onSelectLocality={handleSelectLocality}
                  onNavigate={handleNavigate}
                  wardsGeoJson={wardsGeoJson}
                  liveProperties={liveProperties}
                />
              </Suspense>
            )}

            {activeSection === 'compare' && (
              <Suspense fallback={<GeoSkeleton label="Loading Area-to-Area Comparison..." />}>
                <AreaComparison
                  localities={localities}
                  initialPrimaryId={selectedLocalityId}
                  onSelectLocality={handleSelectLocality}
                  onNavigate={handleNavigate}
                />
              </Suspense>
            )}

            {activeSection === 'water' && (
              <Suspense fallback={<GeoSkeleton label="Loading Water Intelligence Module..." />}>
                <WaterIntelligence
                  locality={selectedLocality}
                  allLocalities={localities}
                  onSelectLocality={handleSelectLocality}
                />
              </Suspense>
            )}

            {activeSection === 'valuation' && (
              <Suspense fallback={<GeoSkeleton label="Loading Price Valuation Engine..." />}>
                <PriceValuation
                  locality={selectedLocality}
                  allLocalities={localities}
                  onSelectLocality={handleSelectLocality}
                  simulateApiError={simulateApiError}
                  liveProperties={liveProperties}
                />
              </Suspense>
            )}

            {activeSection === 'outlook' && (
              <Suspense fallback={<GeoSkeleton label="Loading OLS Future Outlook..." />}>
                <FutureOutlook locality={selectedLocality} />
              </Suspense>
            )}

            {activeSection === 'reports' && (
              <Suspense fallback={<GeoSkeleton label="Preparing Analyst Investment Brief..." />}>
                <AIInvestmentReport
                  locality={selectedLocality}
                  allLocalities={localities}
                  liveProperties={liveProperties}
                  simulateApiError={simulateApiError}
                />
              </Suspense>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer />

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        simulateApiError={simulateApiError}
        onToggleSimulateError={() => setSimulateApiError((v) => !v)}
        onReplayIntro={replayIntro}
        backendHealth={backendHealth}
        onRetryBackend={bootstrapBackend}
      />

      <TerrascoreChatbot
        selectedLocalityId={selectedLocality.id}
        selectedLocalityName={selectedLocality.name}
      />
    </div>
  );
}

export default App;
