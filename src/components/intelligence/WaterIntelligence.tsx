import React, { useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Droplets, Gauge, Waves } from 'lucide-react';
import type { PuneLocality } from '../../types/terrascore';
import { ChamferCard } from '../ui/ChamferCard';
import { DataBadge } from '../ui/DataBadge';
import { SectionHeading } from '../ui/SectionHeading';

interface WaterIntelligenceProps {
  locality: PuneLocality;
  allLocalities: PuneLocality[];
  onSelectLocality: (id: string) => void;
}

export const WaterIntelligence: React.FC<WaterIntelligenceProps> = ({
  locality,
  allLocalities,
  onSelectLocality,
}) => {
  const [seasonView, setSeasonView] = useState<'pre' | 'post'>('pre');
  const w = locality.water;

  // Map groundwater depth adaptively so shallow 2–10m CGWB wells & deep reservoirs both render clearly
  const activeDepth = seasonView === 'pre' ? w.preMonsoonMbgl : w.postMonsoonMbgl;
  const pxPerMeter = w.preMonsoonMbgl <= 14 ? 14 : 3.6;
  const waterSurfaceY = Math.min(220, Math.max(66, 56 + activeDepth * pxPerMeter));

  // Combined Historical + OLS Forecast series
  const combinedDepthSeries = [
    ...w.historicalMbgl.map((d) => ({
      year: d.year,
      historicalPre: d.preMonsoon,
      historicalPost: d.postMonsoon,
    })),
    ...w.forecastMbgl.map((f) => ({
      year: f.year,
      projected: f.projected,
      range: [f.lower95, f.upper95] as [number, number],
      lower95: f.lower95,
      upper95: f.upper95,
    })),
  ];

  const stressColor =
    w.waterStressScore >= 65
      ? '#B66E64'
      : w.waterStressScore >= 40
        ? '#B69B61'
        : '#356B50';

  const cpheeoBenchmarkLpcd = 135;

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="SIGNATURE HYDROGEOLOGICAL MODULE · DECCAN TRAP AQUIFER"
        title="WATER INTELLIGENCE"
        accentWord="INTELLIGENCE"
        asideNote="Understand the resource beneath the surface. Basaltic aquifers in Pune depend on secondary fracture recharge—making depth, drawdown, and pipeline coverage decisive."
      />

      {/* Top Row: Hydrogeological Cross-Section + Key Water Stress Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Custom Animated Groundwater Cross-Section Illustration */}
        <ChamferCard chamfer className="lg:col-span-7 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <span className="eyebrow-label">
                ILLUSTRATIVE HYDROGEOLOGICAL CROSS-SECTION · {locality.name.toUpperCase()}
              </span>
              <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                {w.aquiferType}
              </h3>
            </div>

            <div className="inline-flex border border-hairline bg-soft-white p-0.5 rounded-[2px]">
              <button
                type="button"
                onClick={() => setSeasonView('pre')}
                className={`px-3 py-1 text-[10px] font-mono uppercase transition-colors ${
                  seasonView === 'pre'
                    ? 'bg-deep-ink text-white'
                    : 'text-deep-ink/70 hover:text-deep-ink'
                }`}
              >
                Pre-Monsoon ({w.preMonsoonMbgl}m)
              </button>
              <button
                type="button"
                onClick={() => setSeasonView('post')}
                className={`px-3 py-1 text-[10px] font-mono uppercase transition-colors ${
                  seasonView === 'post'
                    ? 'bg-forest-green text-white'
                    : 'text-deep-ink/70 hover:text-deep-ink'
                }`}
              >
                Post-Monsoon ({w.postMonsoonMbgl}m)
              </button>
            </div>
          </div>

          {/* Scientific SVG Geological Strata + Animated Water Table */}
          <div className="relative border border-hairline bg-[#FAFAF7] overflow-hidden">
            <svg viewBox="0 0 680 260" className="w-full h-56 sm:h-64 block" role="img" aria-label={`Illustrative groundwater depth cross-section for ${locality.name}`}>
              {/* Sky / Surface */}
              <rect x="0" y="0" width="680" height="44" fill="#F0F1EC" />
              {/* Architectural Building Silhouette on Surface */}
              <rect x="52" y="14" width="38" height="30" fill="#8B9B8D" opacity="0.45" />
              <rect x="96" y="6" width="28" height="38" fill="#356B50" opacity="0.65" />
              <line x1="0" y1="44" x2="680" y2="44" stroke="#202923" strokeWidth="1.5" />

              {/* Stratum 1: Topsoil & Alluvium */}
              <rect x="0" y="44" width="680" height="28" fill="#D9DED6" />
              {/* Stratum 2: Weathered Basalt */}
              <rect x="0" y="72" width="680" height="62" fill="#C7CFC4" />
              {/* Stratum 3: Fractured Vesicular Basalt */}
              <rect x="0" y="134" width="680" height="66" fill="#B7C2B8" />
              {/* Stratum 4: Compact Basalt */}
              <rect x="0" y="200" width="680" height="60" fill="#9AA89C" />

              {/* Saturated Groundwater Zone */}
              <rect
                x="0"
                y={waterSurfaceY}
                width="680"
                height={260 - waterSurfaceY}
                fill="#5B6AD0"
                fillOpacity="0.34"
                className="transition-all duration-700 ease-out"
              />

              {/* Animated Water Table Line */}
              <line
                x1="0"
                y1={waterSurfaceY}
                x2="680"
                y2={waterSurfaceY}
                stroke="#3E4CA8"
                strokeWidth="2.8"
                strokeDasharray="6 4"
                className="transition-all duration-700 ease-out"
              />

              {/* Borewell Vertical Shaft */}
              <rect x="180" y="44" width="10" height="196" fill="#202923" fillOpacity="0.82" />
              <line
                x1="185"
                y1="44"
                x2="185"
                y2={waterSurfaceY}
                stroke="#F0F1EC"
                strokeWidth="2"
                className="transition-all duration-700 ease-out"
              />

              {/* Depth Measurement Callout */}
              <line
                x1="214"
                y1="44"
                x2="214"
                y2={waterSurfaceY}
                stroke="#202923"
                strokeWidth="1.2"
                className="transition-all duration-700 ease-out"
              />
              <rect
                x="224"
                y={Math.max(52, waterSurfaceY - 26)}
                width="178"
                height="24"
                fill="#FAFAF7"
                stroke="#202923"
                strokeOpacity="0.2"
                className="transition-all duration-700 ease-out"
              />
              <text
                x="232"
                y={Math.max(68, waterSurfaceY - 10)}
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
                fill="#202923"
                className="transition-all duration-700 ease-out"
              >
                {activeDepth} mbgl ({seasonView === 'pre' ? 'Pre-Monsoon' : 'Post-Monsoon'})
              </text>

              {/* Strata Labels on Right */}
              <text x="500" y="62" fontSize="9.5" fontFamily="Manrope, sans-serif" fill="#202923" opacity="0.7">
                Topsoil / Regolith
              </text>
              <text x="500" y="106" fontSize="9.5" fontFamily="Manrope, sans-serif" fill="#202923" opacity="0.7">
                Weathered Basalt
              </text>
              <text x="500" y="168" fontSize="9.5" fontFamily="Manrope, sans-serif" fill="#202923" opacity="0.75">
                Fractured Basalt Zone
              </text>
              <text x="500" y="232" fontSize="9.5" fontFamily="Manrope, sans-serif" fill="#202923" opacity="0.8">
                Compact Basalt Bedrock
              </text>
            </svg>

            <div className="px-3.5 py-2 border-t border-hairline bg-soft-white flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-deep-ink/60">
              <span>ILLUSTRATIVE CROSS-SECTION (NOT A SITE-SPECIFIC BOREHOLE LOG)</span>
              <span>DRAWDOWN: {w.annualDrawdownMYr} M / YEAR</span>
            </div>
          </div>

          {/* Seasonal Swing & Real CGWB Telemetry Metrics */}
          <div className="grid grid-cols-3 gap-3 mt-4">
            <div className="bg-soft-white border border-hairline p-3">
              <span className="block text-[10px] font-mono uppercase text-deep-ink/55">
                Seasonal Rebound
              </span>
              <span className="font-mono text-lg font-bold text-forest-green">
                {(w.preMonsoonMbgl - w.postMonsoonMbgl).toFixed(1)} m
              </span>
              <span className="block text-[10px] text-deep-ink/60">CGWB pre/post diff</span>
            </div>
            <div className="bg-soft-white border border-hairline p-3">
              <span className="block text-[10px] font-mono uppercase text-deep-ink/55">
                {locality.liveTelemetry ? 'CSV Crisis Share' : 'Summer Tanker Share'}
              </span>
              <span
                className={`font-mono text-lg font-bold ${
                  (locality.liveTelemetry?.crisisZonePct ?? w.tankerDependencePct) >= 50
                    ? 'text-muted-coral'
                    : 'text-deep-ink'
                }`}
              >
                {locality.liveTelemetry
                  ? `${locality.liveTelemetry.crisisZonePct}%`
                  : `${w.tankerDependencePct}%`}
              </span>
              <span className="block text-[10px] text-deep-ink/60">
                {locality.liveTelemetry ? 'Listings flagged in CSV' : 'Offline baseline proxy'}
              </span>
            </div>
            <div className="bg-soft-white border border-hairline p-3">
              <span className="block text-[10px] font-mono uppercase text-deep-ink/55">
                {locality.liveTelemetry ? 'CGWB Drawdown' : 'PMC Pipe Coverage'}
              </span>
              <span className="font-mono text-lg font-bold text-dusty-blue">
                {locality.liveTelemetry ? `${w.annualDrawdownMYr} m/yr` : `${w.pmcPipelineCoveragePct}%`}
              </span>
              <span className="block text-[10px] text-deep-ink/60">
                {locality.liveTelemetry ? 'Well level change rate' : 'Offline baseline proxy'}
              </span>
            </div>
          </div>
        </ChamferCard>

        {/* Right: Water Stress Index, Reservoir & Per-Capita LPCD */}
        <ChamferCard className="lg:col-span-5 p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="eyebrow-label">COMPOSITE WATER STRESS INDEX</span>
              <DataBadge status={locality.dataStatus} />
            </div>

            <div className="flex items-end justify-between border-b border-hairline pb-4">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-4xl font-bold" style={{ color: stressColor }}>
                    {w.waterStressScore}
                  </span>
                  <span className="font-mono text-sm text-deep-ink/50">/ 100 STRESS</span>
                </div>
                <span className="inline-block mt-1 text-xs font-bold text-deep-ink">
                  CGWB Classification: {w.cgwbCategory}
                </span>
              </div>
              <Droplets className="w-8 h-8 opacity-80" style={{ color: stressColor }} />
            </div>

            {/* Progress scale bar */}
            <div className="mt-4">
              <div className="h-2.5 w-full bg-mist-grey/70 overflow-hidden">
                <div
                  className="h-full transition-all duration-700"
                  style={{ width: `${w.waterStressScore}%`, backgroundColor: stressColor }}
                />
              </div>
              <div className="flex justify-between text-[9px] font-mono text-deep-ink/50 mt-1">
                <span>0 · SAFE</span>
                <span>40 · SEMI-CRITICAL</span>
                <span>70+ · OVER-EXPLOITED</span>
              </div>
            </div>

            {/* Reservoir & Dam Context */}
            <div className="mt-5 bg-soft-white border border-hairline p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-deep-ink">
                  <Waves className="w-3.5 h-3.5 text-dusty-blue" />
                  Primary Reservoir Grid
                </span>
                <span className="font-mono font-semibold text-dusty-blue">
                  {w.reservoirStoragePct}% Live Storage
                </span>
              </div>
              <p className="text-xs text-deep-ink/75">{w.nearestReservoir}</p>

              <div className="pt-2.5 border-t border-hairline flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-deep-ink">
                  <Gauge className="w-3.5 h-3.5 text-forest-green" />
                  Per-Capita Availability
                </span>
                <span className="font-mono font-bold text-deep-ink">
                  {w.perCapitaLpcd !== null ? `${w.perCapitaLpcd} LPCD` : 'Unpublished (PMC Norm 150)'}
                </span>
              </div>
              <p className="text-[11px] text-deep-ink/60">
                CPHEEO urban norm: {cpheeoBenchmarkLpcd} LPCD · PMC gross norm: 150–200 LPCD across 8.16M residents (PMC ESR). Ward-level metered LPCD is not published separately.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 text-[11px] text-deep-ink/65 border-t border-hairline pt-3">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-soft-ochre" />
            <span>
              {locality.dataStatus === 'LIVE_API'
                ? 'Sources: Pune_Project CGWB wells (2013–2023), WRD Maharashtra Dam Bulletin (Dec 2026), & PMC ESR.'
                : 'Sources: CGWB Pune District Reports & WRD Maharashtra context.'}
            </span>
          </div>
        </ChamferCard>
      </div>

      {/* Bottom Row: Historical + OLS Forecast Groundwater Chart & Citywide Water Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChamferCard className="lg:col-span-8 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <span className="eyebrow-label">HISTORICAL & OLS TREND PROJECTION (2020–2030)</span>
              <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                GROUNDWATER DEPTH TRAJECTORY (MBGL)
              </h3>
            </div>
            <DataBadge
              status={locality.dataStatus === 'LIVE_API' ? 'LIVE_API' : 'SIMULATED_MODEL'}
              label={
                locality.dataStatus === 'LIVE_API'
                  ? 'CGWB + OLS 95% CI (LIVE)'
                  : 'OLS + 95% CONFIDENCE BAND'
              }
            />
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={combinedDepthSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,41,35,0.08)" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#202923' }} />
                <YAxis
                  reversed
                  domain={[0, 'auto']}
                  tick={{ fontSize: 11, fill: '#202923' }}
                  label={{
                    value: 'Depth (m below ground)',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fontSize: 10, fill: '#718D9A' },
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: 'rgba(32,41,35,0.15)',
                    fontSize: '11px',
                  }}
                />
                <ReferenceLine x={2025} stroke="#8B9B8D" strokeDasharray="4 4" label={{ value: 'Forecast Start', position: 'top', fontSize: 10, fill: '#202923' }} />
                <Area
                  type="monotone"
                  dataKey="upper95"
                  stroke="none"
                  fill="#B69B61"
                  fillOpacity={0.18}
                  name="95% Upper Depth"
                />
                <Line
                  type="monotone"
                  dataKey="historicalPre"
                  stroke="#5B6AD0"
                  strokeWidth={3}
                  dot={{ r: 4.5, fill: '#5B6AD0' }}
                  name="Historical Pre-Monsoon (mbgl)"
                />
                <Line
                  type="monotone"
                  dataKey="historicalPost"
                  stroke="#356B50"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#356B50' }}
                  name="Historical Post-Monsoon (mbgl)"
                />
                <Line
                  type="monotone"
                  dataKey="projected"
                  stroke="#B69B61"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: '#B69B61' }}
                  name="OLS Projected Pre-Monsoon (mbgl)"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <p className="text-[11px] text-deep-ink/60 mt-3 leading-relaxed">
            Inverted Y-axis reflects physical depth below ground level (lower position = deeper water table). Projected values represent linear OLS extrapolation with 95% intervals, not guaranteed outcomes.
          </p>
        </ChamferCard>

        {/* Cross-Pune Water Stress Comparison */}
        <ChamferCard className="lg:col-span-4 p-6">
          <div className="mb-4">
            <span className="eyebrow-label">PUNE WATER STRESS BENCHMARK</span>
            <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
              ALL 10 LOCALITIES
            </h3>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...allLocalities]
                  .sort((a, b) => a.water.waterStressScore - b.water.waterStressScore)
                  .map((l) => ({
                    id: l.id,
                    name: l.name,
                    stress: l.water.waterStressScore,
                  }))}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,41,35,0.06)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#202923' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={84}
                  tick={{ fontSize: 10, fill: '#202923', fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: 'rgba(32,41,35,0.15)',
                    fontSize: '11px',
                  }}
                />
                <Bar
                  dataKey="stress"
                  name="Water Stress (0-100)"
                  barSize={12}
                  onClick={(entry) => {
                    if (entry?.id) onSelectLocality(entry.id);
                  }}
                  className="cursor-pointer"
                >
                  {[...allLocalities]
                    .sort((a, b) => a.water.waterStressScore - b.water.waterStressScore)
                    .map((loc) => (
                      <Cell
                        key={loc.id}
                        fill={
                          loc.id === locality.id
                            ? '#5B6AD0'
                            : loc.water.waterStressScore >= 65
                              ? '#B66E64'
                              : '#8B9B8D'
                        }
                      />
                    ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[10px] font-mono text-deep-ink/55 mt-2">
            Click any bar to switch active locality across TERRASCORE.
          </p>
        </ChamferCard>
      </div>
    </div>
  );
};
