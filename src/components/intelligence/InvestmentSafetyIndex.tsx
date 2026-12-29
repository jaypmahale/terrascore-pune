import React, { useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { CheckCircle2, Info } from 'lucide-react';
import {
  AHP_CRITERIA,
  DEFAULT_SAATY_MATRIX,
  computeAhpEigenvector,
} from '../../services/ahpEngine';
import type { PuneLocality } from '../../types/terrascore';
import { useCountUp } from '../../hooks/useCountUp';
import { ChamferCard } from '../ui/ChamferCard';
import { DataBadge } from '../ui/DataBadge';

interface InvestmentSafetyIndexProps {
  locality: PuneLocality;
  allLocalities?: PuneLocality[];
}

type AhpPreset = 'default' | 'water_first' | 'flood_cautious';

const PRESET_MATRICES: Record<AhpPreset, { label: string; matrix: number[][] }> = {
  default: {
    label: 'TERRASCORE Baseline (Default)',
    matrix: DEFAULT_SAATY_MATRIX,
  },
  water_first: {
    label: 'Aquifer-First Sensitivity',
    matrix: [
      [1, 3, 4, 5, 5, 7],
      [1 / 3, 1, 2, 3, 3, 5],
      [1 / 4, 1 / 2, 1, 2, 2, 4],
      [1 / 5, 1 / 3, 1 / 2, 1, 1.5, 3],
      [1 / 5, 1 / 3, 1 / 2, 1 / 1.5, 1, 2],
      [1 / 7, 1 / 5, 1 / 4, 1 / 3, 1 / 2, 1],
    ],
  },
  flood_cautious: {
    label: 'Monsoon Flood-Cautious',
    matrix: [
      [1, 1, 3, 4, 2, 5],
      [1, 1, 3, 4, 2, 5],
      [1 / 3, 1 / 3, 1, 2, 1 / 2, 3],
      [1 / 4, 1 / 4, 1 / 2, 1, 1 / 2, 2],
      [1 / 2, 1 / 2, 2, 2, 1, 3],
      [1 / 5, 1 / 5, 1 / 3, 1 / 2, 1 / 3, 1],
    ],
  },
};

export const InvestmentSafetyIndex: React.FC<InvestmentSafetyIndexProps> = ({
  locality,
  allLocalities = [],
}) => {
  const [preset, setPreset] = useState<AhpPreset>('default');
  const [showMatrix, setShowMatrix] = useState(false);

  const ahp = useMemo(() => computeAhpEigenvector(PRESET_MATRICES[preset].matrix), [preset]);

  const recalculatedComposite = useMemo(() => {
    return Number(
      locality.hazards
        .reduce((acc, h, idx) => acc + h.safetySubscore * (ahp.weights[idx] ?? h.ahpWeight), 0)
        .toFixed(1)
    );
  }, [locality.hazards, ahp.weights]);

  const animatedScore = useCountUp(recalculatedComposite, 650, 1);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (recalculatedComposite / 100) * circumference;

  const radarData = useMemo(() => {
    const pool = allLocalities.length > 0 ? allLocalities : [locality];
    return locality.hazards.map((h, i) => {
      const dim = AHP_CRITERIA[i]?.shortLabel ?? h.label;
      const meanSubscore = Math.round(
        pool.reduce((acc, item) => acc + (item.hazards[i]?.safetySubscore ?? 65), 0) / pool.length
      );
      return {
        dimension: dim,
        safety: h.safetySubscore,
        baseline: meanSubscore,
        fullMark: 100,
      };
    });
  }, [locality, allLocalities]);

  const statusColor = (status: string) => {
    if (status === 'Favourable') return 'text-forest-green border-forest-green/30 bg-forest-green/10';
    if (status === 'Moderate') return 'text-periwinkle-deep border-periwinkle/45 bg-periwinkle/15';
    if (status === 'Elevated') return 'text-[#8F7434] border-soft-ochre/45 bg-soft-ochre/15';
    return 'text-muted-coral border-muted-coral/40 bg-muted-coral/10';
  };

  const barColor = (score: number) => {
    if (score >= 70) return '#356B50';
    if (score >= 55) return '#5B6AD0';
    if (score >= 42) return '#B69B61';
    return '#B66E64';
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Circular AHP Score + Eigenvector Sensitivity */}
        <ChamferCard chamfer className="lg:col-span-5 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <span className="eyebrow-label">SAATY AHP COMPOSITE SCORE</span>
              <DataBadge status={locality.dataStatus} />
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6 py-3">
              {/* Circular Architectural Gauge */}
              <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                <svg className="w-36 h-36 -rotate-90" viewBox="0 0 140 140">
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#D9DED6"
                    strokeWidth="9"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={recalculatedComposite >= 65 ? '#356B50' : recalculatedComposite >= 52 ? '#B69B61' : '#B66E64'}
                    strokeWidth="9"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-3xl font-bold text-deep-ink">
                    {animatedScore}
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-deep-ink/55">
                    / 100 SAFE
                  </span>
                </div>
              </div>

              <div>
                <span className="inline-block px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.12em] bg-forest-green/10 text-forest-green border border-forest-green/25 mb-2">
                  {locality.safetyBand}
                </span>
                <h3 className="font-condensed-heading text-2xl text-deep-ink">
                  INVESTMENT SAFETY INDEX
                </h3>
                <p className="text-xs text-deep-ink/75 mt-1.5 leading-relaxed">
                  Higher score indicates lower multi-hazard environmental exposure across groundwater, flood, air quality, seismic, rainfall, and slope vectors.
                </p>
              </div>
            </div>

            {/* Scientific CR Verification Box */}
            <div className="mt-4 bg-soft-white border border-hairline p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-deep-ink">
                  <CheckCircle2 className="w-3.5 h-3.5 text-forest-green" />
                  Consistency Ratio (CR):{' '}
                  <span className="font-mono text-forest-green">{ahp.consistencyRatio}</span>
                  <span className="text-[10px] font-mono text-deep-ink/55">(&lt; 0.10 valid)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowMatrix((s) => !s)}
                  className="text-[10px] font-mono uppercase tracking-[0.1em] text-forest-green hover:underline"
                >
                  {showMatrix ? 'Hide Matrix' : 'Inspect Saaty Matrix'}
                </button>
              </div>

              <div className="mt-3">
                <span className="block text-[10px] font-mono uppercase tracking-[0.12em] text-deep-ink/55 mb-1.5">
                  Weighting Sensitivity Preset
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(PRESET_MATRICES) as AhpPreset[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPreset(key)}
                      className={`px-2.5 py-1 text-[10px] font-semibold border transition-colors ${
                        preset === key
                          ? 'bg-deep-ink text-white border-deep-ink'
                          : 'bg-[#FAFAF7] text-deep-ink/75 border-hairline hover:border-deep-ink/30'
                      }`}
                    >
                      {PRESET_MATRICES[key].label}
                    </button>
                  ))}
                </div>
              </div>

              {showMatrix && (
                <div className="mt-3 pt-3 border-t border-hairline overflow-x-auto">
                  <div className="text-[10px] font-mono text-deep-ink/60 mb-2">
                    Saaty 1–9 Pairwise Matrix · λmax = {ahp.lambdaMax} · CI = {ahp.consistencyIndex}
                  </div>
                  <table className="w-full text-[10px] font-mono border-collapse">
                    <thead>
                      <tr className="border-b border-hairline text-deep-ink/55">
                        <th className="py-1 text-left">Factor</th>
                        {AHP_CRITERIA.map((c) => (
                          <th key={c.id} className="py-1 px-1 text-right">
                            {c.shortLabel.slice(0, 4)}
                          </th>
                        ))}
                        <th className="py-1 pl-2 text-right text-forest-green">Wt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PRESET_MATRICES[preset].matrix.map((row, rIdx) => (
                        <tr key={AHP_CRITERIA[rIdx].id} className="border-b border-hairline/60">
                          <td className="py-1 pr-2 font-semibold text-deep-ink">
                            {AHP_CRITERIA[rIdx].shortLabel}
                          </td>
                          {row.map((val, cIdx) => (
                            <td key={cIdx} className="py-1 px-1 text-right text-deep-ink/75">
                              {val >= 1 ? val.toFixed(1).replace(/\.0$/, '') : `1/${Math.round(1 / val)}`}
                            </td>
                          ))}
                          <td className="py-1 pl-2 text-right font-bold text-forest-green">
                            {(ahp.weights[rIdx] * 100).toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-hairline flex items-start gap-2 text-[11px] text-deep-ink/65">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-dusty-blue" />
            <span>{locality.dataQualityNote}</span>
          </div>
        </ChamferCard>

        {/* Right: Radar Chart + Component Contribution Breakdown */}
        <ChamferCard className="lg:col-span-7 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <span className="eyebrow-label">HAZARD SUBSCORE DECOMPOSITION (0–100)</span>
              <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                6-AXIS ENVIRONMENTAL PROFILE
              </h3>
            </div>
            <span className="text-[11px] font-mono text-deep-ink/55">
              HIGHER SUBSCORE = SAFER CONDITION
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-5 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="72%">
                  <PolarGrid stroke="rgba(32,41,35,0.14)" />
                  <PolarAngleAxis
                    dataKey="dimension"
                    tick={{ fill: '#202923', fontSize: 10, fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fill: '#8B9B8D', fontSize: 9 }}
                  />
                  <Radar
                    name="Pune Pilot Median"
                    dataKey="baseline"
                    stroke="#5B6AD0"
                    strokeWidth={2.2}
                    strokeDasharray="4 3"
                    fill="#5B6AD0"
                    fillOpacity={0.22}
                  />
                  <Radar
                    name={locality.name}
                    dataKey="safety"
                    stroke="#356B50"
                    strokeWidth={2.2}
                    fill="#356B50"
                    fillOpacity={0.26}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAFAF7',
                      borderColor: 'rgba(32,41,35,0.16)',
                      fontSize: '11px',
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="md:col-span-7 space-y-3">
              {locality.hazards.map((hazard, idx) => {
                const weight = ahp.weights[idx] ?? hazard.ahpWeight;
                return (
                  <div key={hazard.id} className="border-b border-hairline pb-2.5 last:border-b-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-deep-ink">{hazard.label}</span>
                        <span className="font-mono text-[10px] text-deep-ink/50">
                          w={(weight * 100).toFixed(1)}%
                        </span>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 text-[9px] font-mono uppercase border ${statusColor(
                          hazard.status
                        )}`}
                      >
                        {hazard.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-mist-grey/70 overflow-hidden">
                        <div
                          className="h-full transition-all duration-500"
                          style={{
                            width: `${hazard.safetySubscore}%`,
                            backgroundColor: barColor(hazard.safetySubscore),
                          }}
                        />
                      </div>
                      <span className="font-mono text-xs font-bold text-deep-ink w-8 text-right">
                        {hazard.safetySubscore}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-deep-ink/55 mt-1">
                      <span>{hazard.rawMetric}</span>
                      <span className="font-mono">{hazard.source}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </ChamferCard>
      </div>
    </div>
  );
};
