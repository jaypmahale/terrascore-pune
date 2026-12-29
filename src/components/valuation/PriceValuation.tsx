import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Check, Info, Sliders } from 'lucide-react';
import { terrascoreApi } from '../../services/apiClient';
import { formatInrCompact } from '../../services/valuationHelper';
import type {
  PuneLocality,
  PunePropertyItem,
  ValuationRequest,
  ValuationResponse,
} from '../../types/terrascore';
import { Button } from '../ui/Button';
import { ChamferCard } from '../ui/ChamferCard';
import { DataBadge } from '../ui/DataBadge';
import { EngineVerdictBanner } from '../ui/EngineVerdictBanner';
import { SectionHeading } from '../ui/SectionHeading';
import { EmptyState, GeoSkeleton } from '../ui/Skeleton';

interface PriceValuationProps {
  locality: PuneLocality;
  allLocalities: PuneLocality[];
  onSelectLocality: (id: string) => void;
  simulateApiError: boolean;
  liveProperties?: PunePropertyItem[];
}

export const PriceValuation: React.FC<PriceValuationProps> = ({
  locality,
  allLocalities,
  onSelectLocality,
  simulateApiError,
  liveProperties = [],
}) => {
  const [selectedPropertyName, setSelectedPropertyName] = useState<string>('');
  const [propertyType, setPropertyType] = useState<ValuationRequest['propertyType']>('Apartment');
  const [areaSqft, setAreaSqft] = useState(1150);
  const [buildingAgeYears, setBuildingAgeYears] = useState(4);
  const [floorNumber, setFloorNumber] = useState(6);
  const [metroDistanceKm, setMetroDistanceKm] = useState(1.1);
  const [askingPriceTotalInr, setAskingPriceTotalInr] = useState(
    Math.round(locality.valuation.typicalAskingPerSqft * 1150)
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ValuationResponse | null>(null);
  const [endpointLabel, setEndpointLabel] = useState<string>('');

  // Reset property selection & default asking price when locality changes
  useEffect(() => {
    setSelectedPropertyName('');
    setAskingPriceTotalInr(Math.round(locality.valuation.typicalAskingPerSqft * areaSqft));
  }, [locality.id]);

  // Populate inputs when user selects a real property from Pune_Project CSV
  const handleSelectProperty = (propName: string) => {
    setSelectedPropertyName(propName);
    if (!propName) return;
    const found = liveProperties.find((p) => p.name_property === propName);
    if (found) {
      setAreaSqft(Math.round(found.area_sqft));
      setMetroDistanceKm(Number(found.dist_metro_km.toFixed(1)));
      setAskingPriceTotalInr(Math.round(found.price_lakhs * 100000));
    }
  };

  const runEvaluation = async () => {
    setLoading(true);
    setError(null);
    try {
      const env = await terrascoreApi.fetchValuation(
        {
          localityId: locality.id,
          propertyType,
          areaSqft,
          buildingAgeYears,
          floorNumber,
          metroDistanceKm,
          askingPriceTotalInr,
          propertyName: selectedPropertyName || undefined,
        },
        simulateApiError
      );
      setResult(env.data);
      setEndpointLabel(env.endpoint);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run valuation pipeline.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runEvaluation();
  }, [
    locality.id,
    selectedPropertyName,
    propertyType,
    areaSqft,
    buildingAgeYears,
    floorNumber,
    metroDistanceKm,
    askingPriceTotalInr,
    simulateApiError,
  ]);

  const verdictStyle = (verdict: ValuationResponse['verdict']) => {
    if (verdict === 'UNDERPRICED') {
      return 'bg-forest-green/12 text-forest-green border-forest-green/35';
    }
    if (verdict === 'OVERPRICED') {
      return 'bg-muted-coral/12 text-muted-coral border-muted-coral/35';
    }
    return 'bg-periwinkle/15 text-periwinkle-deep border-periwinkle/45';
  };

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="HEDONIC LOG-LINEAR + XGBOOST + SHAP EXPLAINABILITY"
        title="UNDERSTANDING PROPERTY VALUE."
        accentWord="PROPERTY VALUE."
        asideNote="Compare listed asking prices against environmental-adjusted fair value estimates, prediction intervals, and feature-level SHAP attributions."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Property Parameters Form */}
        <ChamferCard className="lg:col-span-4 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <span className="inline-flex items-center gap-2 eyebrow-label">
              <Sliders className="w-3.5 h-3.5 text-forest-green" />
              Property Configuration
            </span>
            <DataBadge
              status={result?.dataStatus ?? 'SIMULATED_MODEL'}
              label={result?.dataStatus === 'LIVE_API' ? 'LIVE XGBOOST' : 'DEMO PIPELINE'}
            />
          </div>

          {liveProperties.length > 0 && (
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-forest-green font-semibold mb-1.5">
                Inspect Dataset Property ({liveProperties.length} in {locality.name})
              </label>
              <select
                value={selectedPropertyName}
                onChange={(e) => handleSelectProperty(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold bg-forest-green/5 border border-forest-green/35 focus:border-forest-green focus:outline-none"
              >
                <option value="">Custom Property Configuration</option>
                {liveProperties.map((p) => (
                  <option key={`${p.name_property}-${p.latitude}-${p.area_sqft}`} value={p.name_property}>
                    {p.name_property} ({p.bhk} BHK · {Math.round(p.area_sqft)} sqft · ₹{p.price_lakhs}L)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-deep-ink/65 mb-1.5">
              Pune Locality
            </label>
            <select
              value={locality.id}
              onChange={(e) => onSelectLocality(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-soft-white border border-hairline focus:border-forest-green focus:outline-none"
            >
              {allLocalities.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} — {l.subregion}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(['Apartment', 'Row House', 'Villa'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setPropertyType(type)}
                className={`py-2 text-[11px] font-semibold border transition-colors ${
                  propertyType === type
                    ? 'bg-forest-green text-white border-forest-green'
                    : 'bg-soft-white text-deep-ink border-hairline hover:border-deep-ink/30'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase text-deep-ink/60 mb-1">
                Carpet/Sale Area (sq.ft.)
              </label>
              <input
                type="number"
                min={350}
                max={8000}
                step={50}
                value={areaSqft}
                onChange={(e) => setAreaSqft(Math.max(350, Number(e.target.value) || 350))}
                className="w-full px-3 py-2 text-xs font-mono bg-soft-white border border-hairline focus:border-forest-green focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-deep-ink/60 mb-1">
                Building Age (yrs)
              </label>
              <input
                type="number"
                min={0}
                max={45}
                value={buildingAgeYears}
                onChange={(e) => setBuildingAgeYears(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-xs font-mono bg-soft-white border border-hairline focus:border-forest-green focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-deep-ink/60 mb-1">
                Floor Level
              </label>
              <input
                type="number"
                min={0}
                max={40}
                value={floorNumber}
                onChange={(e) => setFloorNumber(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-xs font-mono bg-soft-white border border-hairline focus:border-forest-green focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-deep-ink/60 mb-1">
                Metro Distance (km)
              </label>
              <input
                type="number"
                min={0.1}
                max={15}
                step={0.1}
                value={metroDistanceKm}
                onChange={(e) => setMetroDistanceKm(Math.max(0.1, Number(e.target.value) || 0.1))}
                className="w-full px-3 py-2 text-xs font-mono bg-soft-white border border-hairline focus:border-forest-green focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[10px] font-mono uppercase text-deep-ink/60 mb-1">
              <span>Asking / Listed Price (INR)</span>
              <span className="font-bold text-deep-ink">
                {formatInrCompact(askingPriceTotalInr)}
              </span>
            </div>
            <input
              type="range"
              min={Math.round(locality.valuation.fairPricePerSqft * areaSqft * 0.72)}
              max={Math.round(locality.valuation.fairPricePerSqft * areaSqft * 1.38)}
              step={100000}
              value={askingPriceTotalInr}
              onChange={(e) => setAskingPriceTotalInr(Number(e.target.value))}
              className="w-full accent-forest-green"
            />
            <div className="flex justify-between text-[10px] font-mono text-deep-ink/50 mt-1">
              <span>-28% below fair</span>
              <span>₹{Math.round(askingPriceTotalInr / areaSqft).toLocaleString('en-IN')}/sqft</span>
              <span>+38% above fair</span>
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={runEvaluation} className="w-full">
            Re-run Valuation Check
          </Button>
        </ChamferCard>

        {/* Right: Valuation Output + SHAP Waterfall */}
        <div className="lg:col-span-8 space-y-6">
          {loading ? (
            <GeoSkeleton label="Running XGBoost (xgb_model.joblib) + TreeSHAP pipeline..." />
          ) : error ? (
            <EmptyState
              variant="error"
              title="Valuation Pipeline Unavailable"
              description={`${error} Disable simulated error mode in Settings or retry when /v1/valuation is reachable.`}
              onRetry={runEvaluation}
            />
          ) : result ? (
            <>
              {/* Asking vs Fair Value Comparison Card */}
              <ChamferCard chamfer className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-hairline">
                  <div>
                    <span className="eyebrow-label">VALUATION BENCHMARK · {result.localityName.toUpperCase()}</span>
                    <div className="text-[11px] font-mono text-deep-ink/55 mt-0.5">
                      Endpoint: {endpointLabel}
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 text-xs font-mono font-bold uppercase tracking-[0.12em] border ${verdictStyle(
                      result.verdict
                    )}`}
                  >
                    {result.verdict}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">
                  <div className="bg-soft-white border border-hairline p-4">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.12em] text-deep-ink/55">
                      ASKING PRICE
                    </span>
                    <div className="font-mono text-2xl font-bold text-deep-ink mt-1">
                      {formatInrCompact(result.askingPriceTotalInr)}
                    </div>
                    <span className="text-[11px] font-mono text-deep-ink/60">
                      ₹{result.askingPerSqft.toLocaleString('en-IN')} / sq.ft.
                    </span>
                  </div>

                  <div className="bg-forest-green/8 border border-forest-green/25 p-4">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.12em] text-forest-green font-semibold">
                      ESTIMATED FAIR VALUE
                    </span>
                    <div className="font-mono text-2xl font-bold text-forest-green mt-1">
                      {formatInrCompact(result.estimatedFairTotalInr)}
                    </div>
                    <span className="text-[11px] font-mono text-deep-ink/70">
                      ₹{result.estimatedFairPerSqft.toLocaleString('en-IN')} / sq.ft.
                    </span>
                  </div>

                  <div className="bg-soft-white border border-hairline p-4">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.12em] text-deep-ink/55">
                      VALUATION DIFFERENCE
                    </span>
                    <div
                      className={`font-mono text-2xl font-bold mt-1 ${
                        result.differencePct > 4.5
                          ? 'text-muted-coral'
                          : result.differencePct < -4.5
                            ? 'text-forest-green'
                            : 'text-dusty-blue'
                      }`}
                    >
                      {result.differencePct > 0 ? `+${result.differencePct}%` : `${result.differencePct}%`}
                    </div>
                    <span className="text-[11px] font-mono text-deep-ink/60">
                      {result.dataStatus === 'LIVE_API' ? 'vs. XGBoost fair value' : 'vs. demo fair estimate'}
                    </span>
                  </div>
                </div>

                {/* Prediction Interval Uncertainty Band */}
                <div className="mt-5 bg-[#E9ECF7]/75 border border-periwinkle/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                    <span className="font-bold text-deep-ink">Prediction Interval Uncertainty</span>
                    <span className="font-mono text-[11px] text-periwinkle-deep font-semibold">
                      {result.confidenceLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono text-deep-ink/80">
                    <span>Low: {formatInrCompact(result.intervalLowInr)}</span>
                    <span className="text-periwinkle-deep font-bold">
                      Point: {formatInrCompact(result.estimatedFairTotalInr)}
                    </span>
                    <span>High: {formatInrCompact(result.intervalHighInr)}</span>
                  </div>
                  <div className="relative h-3.5 bg-white/80 border border-periwinkle/20 mt-2">
                    <div className="absolute inset-y-0 left-[22%] right-[22%] bg-periwinkle/35 border-x-2 border-periwinkle" />
                    <div className="absolute inset-y-0 left-1/2 w-0.5 bg-deep-ink" />
                  </div>
                </div>

                {result.syntheticIgrLakhs !== undefined && result.syntheticIgrLakhs !== null && (
                  <div className="mt-3 px-4 py-2.5 bg-mist-grey/40 border border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-deep-ink">
                      Dataset Synthetic IGR Benchmark (Pune_Project CSV):{' '}
                      <span className="font-mono">₹{result.syntheticIgrLakhs.toFixed(2)} L</span>
                    </span>
                    {result.propertyMeta?.nearestMetro && (
                      <span className="font-mono text-[11px] text-deep-ink/65">
                        Nearest Metro: {result.propertyMeta.nearestMetro} ({result.propertyMeta.distMetroKm} km) · IT Hub: {result.propertyMeta.nearestItPark} ({result.propertyMeta.distItParkKm} km)
                      </span>
                    )}
                  </div>
                )}

                {/* Caveats */}
                <div className="mt-4 space-y-1.5">
                  {result.caveats.map((c) => (
                    <div key={c} className="flex items-start gap-2 text-[11px] text-deep-ink/70">
                      <AlertTriangle className="w-3.5 h-3.5 text-soft-ochre mt-0.5 shrink-0" />
                      <span>{c}</span>
                    </div>
                  ))}
                </div>
              </ChamferCard>

              {result.engineVerdict && (
                <EngineVerdictBanner
                  verdict={result.engineVerdict}
                  contextBadge={`VALUATION + RISK ENGINE VERDICT · ${result.localityName.toUpperCase()}`}
                />
              )}

              {/* SHAP Feature Contribution Breakdown */}
              <ChamferCard className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <span className="eyebrow-label">
                      SHAP FEATURE EXPLAINABILITY (INR / SQ.FT. ATTRIBUTION)
                    </span>
                    <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                      WHAT DRIVES THIS FAIR VALUE?
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-deep-ink/65">
                    Base Value: ₹{result.baseValuePerSqft.toLocaleString('en-IN')}/sq.ft.
                  </span>
                </div>

                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={result.shapBreakdown}
                      layout="vertical"
                      margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,41,35,0.08)" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: '#202923' }} />
                      <YAxis
                        type="category"
                        dataKey="feature"
                        width={180}
                        tick={{ fontSize: 10, fill: '#202923', fontWeight: 600 }}
                      />
                      <ReferenceLine x={0} stroke="#202923" strokeWidth={1.2} />
                      <Tooltip
                        formatter={(val: number) => [`${val >= 0 ? '+' : ''}₹${val}/sq.ft.`, 'SHAP Impact']}
                        contentStyle={{
                          backgroundColor: '#FAFAF7',
                          borderColor: 'rgba(32,41,35,0.15)',
                          fontSize: '11px',
                        }}
                      />
                      <Bar dataKey="impactInrPerSqft" barSize={16}>
                        {result.shapBreakdown.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.impactInrPerSqft >= 0 ? '#356B50' : '#B66E64'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 pt-4 border-t border-hairline">
                  {result.shapBreakdown.map((item) => (
                    <div
                      key={item.feature}
                      className="flex items-start justify-between gap-3 bg-soft-white border border-hairline p-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-deep-ink flex items-center gap-1.5">
                          {item.impactInrPerSqft >= 0 ? (
                            <Check className="w-3.5 h-3.5 text-forest-green shrink-0" />
                          ) : (
                            <Info className="w-3.5 h-3.5 text-muted-coral shrink-0" />
                          )}
                          <span>{item.feature}</span>
                        </div>
                        <p className="text-[11px] text-deep-ink/65 mt-0.5">{item.humanNote}</p>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold shrink-0 ${
                          item.impactInrPerSqft >= 0 ? 'text-forest-green' : 'text-muted-coral'
                        }`}
                      >
                        {item.impactInrPerSqft >= 0 ? '+' : ''}₹{item.impactInrPerSqft}
                      </span>
                    </div>
                  ))}
                </div>
              </ChamferCard>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
