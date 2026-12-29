import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Droplets, IndianRupee, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import type { AppSectionId, PuneLocality, PunePropertyItem } from '../../types/terrascore';
import { useCountUp } from '../../hooks/useCountUp';
import { Button } from '../ui/Button';
import { ChamferCard } from '../ui/ChamferCard';
import { DataBadge } from '../ui/DataBadge';
import { MapExplorer } from '../maps/MapExplorer';

interface CityOverviewProps {
  localities: PuneLocality[];
  selectedLocality: PuneLocality;
  recentIds: string[];
  onSelectLocality: (id: string) => void;
  onNavigate: (section: AppSectionId) => void;
  wardsGeoJson?: GeoJSON.FeatureCollection | null;
  liveProperties?: PunePropertyItem[];
}

export const CityOverview: React.FC<CityOverviewProps> = ({
  localities,
  selectedLocality,
  recentIds,
  onSelectLocality,
  onNavigate,
  wardsGeoJson = null,
  liveProperties = [],
}) => {
  const animatedSafety = useCountUp(selectedLocality.investmentSafetyIndex, 650, 1);
  const animatedStress = useCountUp(selectedLocality.water.waterStressScore, 650, 0);

  const sortedBySafety = [...localities].sort(
    (a, b) => b.investmentSafetyIndex - a.investmentSafetyIndex
  );

  return (
    <div className="space-y-12">
      {/* Editorial Hero Composition inspired by architectural magazine layouts */}
      <section className="pt-4 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <span className="w-8 h-[1px] bg-forest-green" />
            <span className="eyebrow-label">PUNE PILOT · GEOSPATIAL DECISION SUPPORT</span>
          </div>
          <DataBadge
            status={selectedLocality.dataStatus}
            lastUpdated={selectedLocality.lastUpdated}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-9">
            <h1 className="font-editorial text-4xl sm:text-6xl lg:text-7xl xl:text-[78px] text-deep-ink leading-[0.90] tracking-tight">
              INTELLIGENCE <span className="text-forest-green">BENEATH</span>
            </h1>

            <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="group inline-flex items-center justify-between gap-4 bg-forest-green hover:bg-[#2A5640] text-white px-5 py-3.5 chamfer-tr transition-all duration-200 hover:-translate-y-[1px] shadow-sm shrink-0"
              >
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] font-semibold">
                  Explore Interactive Map
                </span>
                <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <span className="font-editorial text-4xl sm:text-6xl lg:text-7xl xl:text-[78px] text-deep-ink leading-[0.90] tracking-tight">
                EVERY ADDRESS
              </span>
            </div>
          </div>

          <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-hairline pt-4 lg:pt-0 lg:pl-5">
            <span className="block w-8 h-[1px] bg-deep-ink/40 mb-2.5" />
            <p className="text-xs sm:text-[13px] text-deep-ink/75 leading-relaxed">
              Every location tells a story. Discover groundwater stress, AHP hazard resilience, and fair market value before committing capital.
            </p>
          </div>
        </div>
      </section>

      {/* Asymmetric Main Workspace: Large Map Centrepiece + Intelligence Side Column */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: Prominent Map Canvas */}
        <div className="lg:col-span-8">
          <div className="flex items-center justify-between px-3 py-2 bg-[#FAFAF7] border-x border-t border-hairline text-[10px] font-mono uppercase tracking-[0.14em] text-deep-ink/60">
            <span>
              {selectedLocality.coordinates[1].toFixed(4)}° N ·{' '}
              {selectedLocality.coordinates[0].toFixed(4)}° E
            </span>
            <span className="hidden sm:inline">PUNE METROPOLITAN BASIN</span>
            <span>ELEV {selectedLocality.environment.elevationM}M MSL</span>
          </div>

          <MapExplorer
            localities={localities}
            selectedLocalityId={selectedLocality.id}
            onSelectLocality={onSelectLocality}
            onOpenReport={() => onNavigate('location')}
            heightClass="h-[460px] sm:h-[540px] lg:h-[590px]"
            initialOverlay="water_stress"
            wardsGeoJson={wardsGeoJson}
            liveProperties={liveProperties}
          />
        </div>

        {/* Right 4 Columns: Active Locality Brief + Pilot Locality Selector */}
        <div className="lg:col-span-4 space-y-5">
          {/* Active Locality Intelligence Card (Chamfered Architectural Frame) */}
          <ChamferCard chamfer className="p-6">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-hairline">
              <div>
                <span className="eyebrow-label">{selectedLocality.wardTag}</span>
                <h2 className="font-condensed-heading text-3xl text-deep-ink mt-1">
                  {selectedLocality.name}
                </h2>
                <p className="text-xs text-deep-ink/65 mt-0.5">{selectedLocality.subregion}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('location')}
                aria-label="Open full locality report"
                className="w-9 h-9 bg-forest-green text-white flex items-center justify-center hover:bg-[#2A5640] transition-colors shrink-0 rounded-[2px]"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-deep-ink/80 leading-relaxed mt-4">
              {selectedLocality.summary}
            </p>

            {/* Primary Asymmetric Metrics */}
            <div className="grid grid-cols-2 gap-3 mt-5">
              <div className="bg-soft-white border border-hairline p-3.5">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase text-deep-ink/60">
                  <span>AHP Safety</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-forest-green" />
                </div>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold text-forest-green">
                    {animatedSafety}
                  </span>
                  <span className="text-xs font-mono text-deep-ink/50">/100</span>
                </div>
                <span className="text-[10px] font-semibold text-deep-ink/70">
                  {selectedLocality.safetyBand}
                </span>
              </div>

              <div className="bg-soft-white border border-hairline p-3.5">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase text-deep-ink/60">
                  <span>Water Stress</span>
                  <Droplets
                    className={`w-3.5 h-3.5 ${
                      selectedLocality.water.waterStressScore >= 60
                        ? 'text-muted-coral'
                        : 'text-dusty-blue'
                    }`}
                  />
                </div>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span
                    className={`font-mono text-2xl font-bold ${
                      selectedLocality.water.waterStressScore >= 60
                        ? 'text-muted-coral'
                        : 'text-dusty-blue'
                    }`}
                  >
                    {animatedStress}
                  </span>
                  <span className="text-xs font-mono text-deep-ink/50">/100</span>
                </div>
                <span className="text-[10px] font-semibold text-deep-ink/70">
                  CGWB: {selectedLocality.water.cgwbCategory}
                </span>
              </div>
            </div>

            {/* Demo Fair Valuation Strip */}
            <div className="mt-3 bg-periwinkle/10 border border-periwinkle/30 p-3.5 flex items-center justify-between">
              <div>
                <span className="block text-[10px] font-mono uppercase text-periwinkle-deep font-semibold">
                  Fair Value Benchmark
                </span>
                <span className="font-mono text-sm font-bold text-deep-ink">
                  ₹{selectedLocality.valuation.fairPricePerSqft.toLocaleString('en-IN')}/sq.ft.
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="border-periwinkle/40 hover:border-periwinkle"
                onClick={() => onNavigate('valuation')}
              >
                <span className="inline-flex items-center gap-1 text-periwinkle-deep">
                  <IndianRupee className="w-3 h-3" />
                  Value Check
                </span>
              </Button>
            </div>

            {/* Deep-Dive Action Links */}
            <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-hairline">
              <button
                type="button"
                onClick={() => onNavigate('water')}
                className="px-3 py-2 text-left border border-periwinkle/25 border-l-4 border-l-periwinkle bg-periwinkle/5 hover:bg-periwinkle/10 transition-colors"
              >
                <span className="block text-[9px] font-mono uppercase text-periwinkle-deep font-semibold">
                  Signature Module
                </span>
                <span className="text-xs font-bold text-deep-ink">Water Intelligence →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="px-3 py-2 text-left border border-forest-green/25 border-l-4 border-l-forest-green bg-forest-green/5 hover:bg-forest-green/10 transition-colors"
              >
                <span className="block text-[9px] font-mono uppercase text-forest-green font-semibold">
                  Analyst Brief
                </span>
                <span className="text-xs font-bold text-deep-ink">Investment Brief →</span>
              </button>
            </div>
          </ChamferCard>

          {/* Recently Explored & Locality Switcher */}
          <ChamferCard className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="eyebrow-label">PUNE PILOT LOCALITIES ({localities.length})</span>
              {recentIds.length > 1 && (
                <span className="text-[10px] font-mono text-deep-ink/50">
                  {recentIds.length} explored
                </span>
              )}
            </div>

            <div className="divide-y divide-hairline max-h-64 overflow-y-auto pr-1">
              {sortedBySafety.map((loc) => {
                const isSelected = loc.id === selectedLocality.id;
                const isRecent = recentIds.includes(loc.id);
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => onSelectLocality(loc.id)}
                    className={`w-full py-2.5 px-2 flex items-center justify-between gap-2 text-left transition-colors ${
                      isSelected ? 'bg-forest-green/10' : 'hover:bg-mist-grey/35'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-forest-green' : 'text-deep-ink/40'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-deep-ink truncate">
                            {loc.name}
                          </span>
                          {isRecent && !isSelected && (
                            <span className="w-1.5 h-1.5 rounded-full bg-periwinkle" title="Recently explored" />
                          )}
                        </div>
                        <span className="block text-[10px] text-deep-ink/55 truncate">
                          {loc.water.cgwbCategory} · {loc.environment.aqiAnnualAvg} AQI
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-xs font-bold text-forest-green">
                        {loc.investmentSafetyIndex}
                      </span>
                      <span className="block text-[9px] font-mono text-deep-ink/45">AHP</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </ChamferCard>
        </div>
      </section>

      {/* Lower Analytical Summary: Pune Micro-Market Comparison Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChamferCard className="lg:col-span-8 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <span className="eyebrow-label">CROSS-LOCALITY ENVIRONMENTAL PULSE</span>
              <h3 className="font-condensed-heading text-2xl sm:text-3xl text-deep-ink mt-1">
                SAFETY INDEX VS. WATER STRESS ACROSS PUNE
              </h3>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className="btn-editorial btn-editorial-secondary text-[11px] py-1.5 px-3"
              >
                Compare Areas
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <DataBadge status={selectedLocality.dataStatus} />
            </div>
          </div>

          <div className="space-y-3">
            {sortedBySafety.map((loc, idx) => {
              const active = loc.id === selectedLocality.id;
              return (
                <motion.button
                  key={loc.id}
                  type="button"
                  initial={{ opacity: 0, x: -8 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.03, duration: 0.35 }}
                  onClick={() => onSelectLocality(loc.id)}
                  className={`w-full text-left p-2.5 border transition-all grid grid-cols-12 items-center gap-3 ${
                    active
                      ? 'border-periwinkle bg-periwinkle/10'
                      : 'border-transparent hover:border-hairline hover:bg-soft-white'
                  }`}
                >
                  <div className="col-span-4 sm:col-span-3">
                    <span className="text-xs font-bold text-deep-ink block truncate">
                      {loc.name}
                    </span>
                    <span className="text-[10px] font-mono text-deep-ink/55">
                      {loc.water.preMonsoonMbgl} mbgl
                    </span>
                  </div>

                  <div className="col-span-5 sm:col-span-6 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-mist-grey/70 overflow-hidden">
                        <div
                          className="h-full bg-forest-green transition-all duration-500"
                          style={{ width: `${loc.investmentSafetyIndex}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] w-7 text-right text-forest-green font-semibold">
                        {loc.investmentSafetyIndex}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-mist-grey/50 overflow-hidden">
                        <div
                          className="h-full transition-all duration-500"
                          style={{
                            width: `${loc.water.waterStressScore}%`,
                            backgroundColor:
                              loc.water.waterStressScore >= 60 ? '#B66E64' : '#5B6AD0',
                          }}
                        />
                      </div>
                      <span className="font-mono text-[10px] w-7 text-right text-deep-ink/65">
                        {loc.water.waterStressScore}
                      </span>
                    </div>
                  </div>

                  <div className="col-span-3 text-right hidden sm:block">
                    <span className="font-mono text-xs font-semibold text-deep-ink">
                      ₹{loc.valuation.fairPricePerSqft.toLocaleString('en-IN')}
                    </span>
                    <span className="block text-[9px] font-mono text-deep-ink/45">
                      {loc.dataStatus === 'LIVE_API' ? 'LIVE FAIR/SQFT' : 'DEMO FAIR/SQFT'}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-hairline flex flex-wrap items-center gap-6 text-[11px] font-mono text-deep-ink/65">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 bg-forest-green inline-block" /> AHP Investment Safety Index (Higher = Safer)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-1.5 bg-periwinkle inline-block" /> Moderate Water Stress
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-1.5 bg-muted-coral inline-block" /> Critical Water Stress (&ge;60)
            </span>
          </div>
        </ChamferCard>

        {/* Extensible Future Capabilities (Honest Roadmap Card) */}
        <ChamferCard className="lg:col-span-4 p-6 flex flex-col justify-between bg-[#E9ECF7] border-periwinkle/30">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <span className="eyebrow-label">ARCHITECTURE ROADMAP</span>
              <DataBadge status="ROADMAP" />
            </div>
            <h3 className="font-condensed-heading text-2xl text-deep-ink">
              EXTENSIBLE INTELLIGENCE PIPELINE
            </h3>
            <p className="text-xs text-deep-ink/75 mt-2 leading-relaxed">
              The following capabilities are scoped in the TERRASCORE architecture and are NOT yet operational in the Pune pilot:
            </p>

            <ul className="mt-5 space-y-3 text-xs">
              {[
                {
                  title: 'Hospitals, Schools, Metro & IT Hubs',
                  note: 'Active from Pune_Project proximity joins & map icons',
                },
                {
                  title: 'MahaRERA & Builder Risk Track Record',
                  note: 'Active via builder_risk_processed.csv & RAG index',
                },
                {
                  title: 'Parcel-Level Maharashtra IGR Deeds',
                  note: 'Planned to replace synthetic_igr_registered_price_lakhs',
                },
                {
                  title: 'Pan-India Expansion & Backtests',
                  note: 'Chennai 2019 & Bengaluru 2023–24 validation planned',
                },
              ].map((item) => (
                <li key={item.title} className="border-l-2 border-periwinkle/65 pl-3 py-0.5">
                  <div className="font-bold text-deep-ink flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-periwinkle shrink-0" />
                    {item.title}
                  </div>
                  <div className="text-[11px] text-deep-ink/60 mt-0.5">{item.note}</div>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-hairline text-[11px] font-mono text-deep-ink/65">
            FastAPI contracts: /v1/score · /v1/valuation · /v1/forecast · /v1/rationale
          </div>
        </ChamferCard>
      </section>
    </div>
  );
};
