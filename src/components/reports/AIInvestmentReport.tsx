import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, FileText, Printer, ShieldCheck } from 'lucide-react';
import { terrascoreApi } from '../../services/apiClient';
import type {
  InvestmentBriefData,
  OllamaRationaleResponse,
  PuneLocality,
  PunePropertyItem,
} from '../../types/terrascore';
import { Button } from '../ui/Button';
import { ChamferCard } from '../ui/ChamferCard';
import { DataBadge } from '../ui/DataBadge';
import { EngineVerdictBanner, deriveLocalityVerdict } from '../ui/EngineVerdictBanner';
import { SectionHeading } from '../ui/SectionHeading';
import { EmptyState, GeoSkeleton } from '../ui/Skeleton';

interface AIInvestmentReportProps {
  locality: PuneLocality;
  allLocalities: PuneLocality[];
  liveProperties?: PunePropertyItem[];
  simulateApiError: boolean;
}

export const AIInvestmentReport: React.FC<AIInvestmentReportProps> = ({
  locality,
  allLocalities,
  liveProperties = [],
  simulateApiError,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<InvestmentBriefData | null>(null);
  const [endpointLabel, setEndpointLabel] = useState('');
  const [intent, setIntent] = useState<'Homebuyer' | 'Investor'>('Investor');
  const [selectedPropertyName, setSelectedPropertyName] = useState<string>('');
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmResult, setLlmResult] = useState<OllamaRationaleResponse | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({
    strengths: true,
    risks: true,
    water: true,
    valuation: true,
    outlook: true,
    considerations: true,
  });

  const loadBrief = async (propName?: string) => {
    setLoading(true);
    setError(null);
    try {
      const env = await terrascoreApi.fetchRationale(
        locality.id,
        simulateApiError,
        allLocalities,
        propName || undefined
      );
      setBrief(env.data);
      setEndpointLabel(env.endpoint);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to retrieve investment brief.');
      setBrief(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedPropertyName('');
    setLlmResult(null);
    loadBrief();
  }, [locality.id, simulateApiError]);

  const handleSelectPropertyScope = (name: string) => {
    setSelectedPropertyName(name);
    setLlmResult(null);
    loadBrief(name || undefined);
  };

  const handleRunOllamaAudit = async () => {
    setLlmLoading(true);
    const res = await terrascoreApi.fetchOllamaAudit(
      locality.id,
      selectedPropertyName || undefined,
      intent
    );
    setLlmResult(res);
    setLlmLoading(false);
  };

  const toggleSection = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="STRUCTURED ANALYST SYNTHESIS · /V1/RATIONALE"
        title="YOUR INVESTMENT BRIEF."
        accentWord="INVESTMENT BRIEF."
        asideNote="An editorial analyst memorandum combining AHP hazard scores, Water Intelligence, Hedonic/XGBoost SHAP drivers, and OLS outlook."
      />

      {loading ? (
        <GeoSkeleton label="Synthesizing structured locality memorandum..." />
      ) : error ? (
        <EmptyState
          variant="error"
          title="AI Rationale Service Unavailable"
          description={`${error} TERRASCORE never fabricates live AI conclusions when /v1/rationale is unreachable.`}
          onRetry={() => loadBrief(selectedPropertyName || undefined)}
        />
      ) : brief ? (
        <div className="space-y-4">
          {liveProperties.length > 0 && (
            <div className="bg-[#FAFAF7] border border-hairline px-4 py-3 flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="text-xs">
                <span className="font-mono uppercase tracking-wider text-deep-ink/55 mr-2">
                  REPORT SCOPE:
                </span>
                <span className="font-semibold text-deep-ink">
                  {selectedPropertyName ? `Project Deep-Dive (${selectedPropertyName})` : `${locality.name} Locality Aggregate`}
                </span>
              </div>
              <select
                value={selectedPropertyName}
                onChange={(e) => handleSelectPropertyScope(e.target.value)}
                aria-label="Choose property or locality scope for investment brief"
                className="px-3 py-1.5 text-xs bg-white border border-deep-ink/20 focus:border-forest-green focus:outline-none max-w-xs sm:max-w-sm"
              >
                <option value="">All {locality.name} Listings (Locality Aggregate)</option>
                {liveProperties.slice(0, 60).map((p) => (
                  <option key={`${p.name_property}-${p.latitude}`} value={p.name_property}>
                    {p.name_property} · ₹{p.price_lakhs}L ({p.percent_diff >= 0 ? `+${p.percent_diff.toFixed(1)}` : p.percent_diff.toFixed(1)}%)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Editorial Analyst Memorandum */}
          <ChamferCard chamfer className="lg:col-span-8 p-6 sm:p-10 space-y-6">
            {/* Document Masthead */}
            <div className="border-b-2 border-deep-ink pb-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-forest-green font-bold">
                  <FileText className="w-3.5 h-3.5" />
                  <span>TERRASCORE ANALYST MEMORANDUM · {locality.wardTag}</span>
                  {brief.archetypeLabel && (
                    <span className="px-2 py-0.5 bg-periwinkle/12 text-periwinkle border border-periwinkle/25 rounded-[2px]">
                      {brief.archetypeLabel}
                    </span>
                  )}
                </div>
                <h3 className="font-editorial text-3xl sm:text-4xl text-deep-ink mt-2">
                  {selectedPropertyName ? `${selectedPropertyName.toUpperCase()} · ${locality.name.toUpperCase()}` : `${locality.name.toUpperCase()} — PUNE`}
                </h3>
                <p className="text-sm font-semibold text-forest-green mt-1.5">
                  {brief.headlineVerdict}
                </p>
                {(brief.infrastructureSummary || brief.marketSpreadNote) && (
                  <div className="flex flex-wrap gap-3 mt-2 text-[11px] font-mono text-deep-ink/60">
                    {brief.infrastructureSummary && <span>{brief.infrastructureSummary}</span>}
                    {brief.marketSpreadNote && <span>· {brief.marketSpreadNote}</span>}
                  </div>
                )}
              </div>

              <div className="flex flex-col items-end gap-2 no-print">
                <DataBadge
                  status={locality.dataStatus}
                  label={locality.dataStatus === 'LIVE_API' ? 'LIVE DATASET BRIEF' : 'DEMO ANALYST BRIEF'}
                />
                <Button variant="secondary" size="sm" onClick={() => window.print()}>
                  <span className="inline-flex items-center gap-1.5">
                    <Printer className="w-3.5 h-3.5" />
                    Print / Export PDF
                  </span>
                </Button>
              </div>
            </div>

            {/* Engine Verdict Callout */}
            <EngineVerdictBanner
              verdict={brief.engineVerdict ?? deriveLocalityVerdict(locality)}
              contextBadge={
                selectedPropertyName
                  ? `PROPERTY DECISION VERDICT · ${selectedPropertyName.toUpperCase()}`
                  : `LOCALITY DECISION VERDICT · ${locality.name.toUpperCase()}`
              }
            />

            {/* Executive Summary */}
            <div className="bg-soft-white border-l-4 border-forest-green p-4 sm:p-5">
              <span className="eyebrow-label block mb-1.5">01 · EXECUTIVE SUMMARY</span>
              <p className="text-sm text-deep-ink/85 leading-relaxed">{brief.executiveSummary}</p>
            </div>

            {/* Expandable Structured Sections */}
            {[
              {
                key: 'strengths',
                num: '02',
                title: 'Location Strengths',
                content: (
                  <ul className="space-y-2 text-xs sm:text-sm text-deep-ink/80 list-disc pl-5">
                    {brief.strengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                ),
              },
              {
                key: 'risks',
                num: '03',
                title: 'Environmental & Physical Risks',
                content: (
                  <ul className="space-y-2 text-xs sm:text-sm text-deep-ink/80 list-disc pl-5">
                    {brief.environmentalRisks.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                ),
              },
              {
                key: 'water',
                num: '04',
                title: 'Water Stress Assessment',
                content: (
                  <div className="text-xs sm:text-sm text-deep-ink/80 space-y-2">
                    <p>{brief.waterOutlookSummary}</p>
                    <p className="font-mono text-xs text-deep-ink/65">
                      Pre-Monsoon Depth: {locality.water.preMonsoonMbgl} mbgl · Reservoir: {locality.water.nearestReservoir} ({locality.water.reservoirStoragePct}%) · CGWB Status: {locality.water.cgwbCategory}
                    </p>
                  </div>
                ),
              },
              {
                key: 'valuation',
                num: '05',
                title: 'Valuation & SHAP Price Drivers',
                content: (
                  <div className="space-y-3 text-xs sm:text-sm text-deep-ink/80">
                    <p>{brief.valuationInterpretation}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {locality.valuation.shapContributions.map((c) => (
                        <div key={c.feature} className="bg-soft-white border border-hairline p-2.5 text-xs flex justify-between gap-2">
                          <span className="font-semibold text-deep-ink">{c.feature}</span>
                          <span
                            className={`font-mono font-bold shrink-0 ${
                              c.impactInrPerSqft >= 0 ? 'text-forest-green' : 'text-muted-coral'
                            }`}
                          >
                            {c.impactInrPerSqft >= 0 ? '+' : ''}₹{c.impactInrPerSqft}/sqft
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              },
              {
                key: 'outlook',
                num: '06',
                title: 'Long-Term Forecast Outlook',
                content: <p className="text-xs sm:text-sm text-deep-ink/80">{brief.longTermOutlook}</p>,
              },
              {
                key: 'considerations',
                num: '07',
                title: 'Due Diligence Checklist Before Investing',
                content: (
                  <ul className="space-y-2 text-xs sm:text-sm text-deep-ink/80 list-disc pl-5">
                    {brief.considerations.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                ),
              },
            ].map((sec) => {
              const isOpen = expandedKeys[sec.key];
              return (
                <div key={sec.key} className="border-b border-hairline pb-4">
                  <button
                    type="button"
                    onClick={() => toggleSection(sec.key)}
                    className="w-full flex items-center justify-between gap-3 py-1 text-left group"
                  >
                    <span className="font-condensed-heading text-xl text-deep-ink group-hover:text-forest-green transition-colors">
                      {sec.num} · {sec.title.toUpperCase()}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-deep-ink/55" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-deep-ink/55" />
                    )}
                  </button>
                  {isOpen && <div className="mt-3">{sec.content}</div>}
                </div>
              );
            })}
          </ChamferCard>

          {/* Right Metadata & Data Integrity Sidebar */}
          <div className="lg:col-span-4 space-y-5">
            <ChamferCard tone="mist" className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-forest-green" />
                <span className="eyebrow-label">CONFIDENCE & DATA INTEGRITY</span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-hairline pb-2">
                  <span className="text-deep-ink/65">Confidence Band</span>
                  <span className="font-semibold text-deep-ink">{brief.confidenceLevel}</span>
                </div>
                <div className="flex justify-between border-b border-hairline pb-2">
                  <span className="text-deep-ink/65">AHP Consistency (CR)</span>
                  <span className="font-mono font-bold text-forest-green">
                    {locality.ahpConsistencyRatio} (&lt; 0.10)
                  </span>
                </div>
                <div className="flex justify-between border-b border-hairline pb-2">
                  <span className="text-deep-ink/65">Last Updated</span>
                  <span className="font-mono text-deep-ink">{locality.lastUpdated}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-deep-ink/65">Pipeline Source</span>
                  <span className="font-mono text-[11px] text-deep-ink text-right">{endpointLabel}</span>
                </div>
              </div>

              <p className="text-[11px] text-deep-ink/70 leading-relaxed pt-2 border-t border-hairline">
                When connected to Pune_Project FastAPI, summary metrics reflect live PUNE_FINAL_PREDICTIONS.csv aggregates. Run the Ollama panel below for live Llama 3.2 synthesis.
              </p>
            </ChamferCard>

            {/* Live Ollama (llama3.2:1b) Audit Panel from Pune_Project */}
            <ChamferCard className="p-6 space-y-4 no-print bg-[#E9ECF7]/80 border-periwinkle/35">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 eyebrow-label text-periwinkle-deep">
                  <Cpu className="w-3.5 h-3.5 text-periwinkle-deep" />
                  LOCAL OLLAMA RISK AUDITOR
                </span>
                <DataBadge
                  status={llmResult?.status === 'OLLAMA_LIVE' ? 'LIVE_API' : 'SIMULATED_MODEL'}
                  label={llmResult?.status === 'OLLAMA_LIVE' ? 'LLAMA 3.2 LIVE' : 'LLAMA 3.2'}
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(['Investor', 'Homebuyer'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setIntent(mode)}
                    className={`py-1.5 text-[11px] font-semibold border transition-colors ${
                      intent === mode
                        ? 'bg-forest-green text-white border-forest-green'
                        : 'bg-soft-white text-deep-ink border-hairline'
                    }`}
                  >
                    {mode} Lens
                  </button>
                ))}
              </div>

              {liveProperties.length > 0 && (
                <select
                  value={selectedPropertyName}
                  onChange={(e) => handleSelectPropertyScope(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-soft-white border border-hairline focus:border-forest-green focus:outline-none"
                >
                  <option value="">{locality.name} Ward Aggregate</option>
                  {liveProperties.slice(0, 40).map((p) => (
                    <option key={`${p.name_property}-${p.latitude}`} value={p.name_property}>
                      {p.name_property} (₹{p.price_lakhs}L)
                    </option>
                  ))}
                </select>
              )}

              <Button
                variant="chamfer"
                size="sm"
                className="w-full"
                onClick={handleRunOllamaAudit}
                disabled={llmLoading}
              >
                {llmLoading ? 'Querying Ollama llama3.2:1b...' : 'Generate Live Ollama Audit'}
              </Button>

              {llmResult && (
                <div className="bg-soft-white border border-hairline p-3.5 text-xs leading-relaxed text-deep-ink/85 whitespace-pre-line">
                  {llmResult.status === 'OLLAMA_LIVE' && llmResult.audit ? (
                    llmResult.audit
                  ) : (
                    <span className="text-deep-ink/70">{llmResult.detail}</span>
                  )}
                </div>
              )}
            </ChamferCard>
          </div>
        </div>
        </div>
      ) : null}
    </div>
  );
};
