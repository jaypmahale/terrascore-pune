import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Droplets,
  Home,
  Briefcase,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type { AppSectionId, PuneLocality } from '../../types/terrascore';
import { deriveLocalityVerdict } from '../ui/EngineVerdictBanner';

interface AreaComparisonProps {
  localities: PuneLocality[];
  initialPrimaryId: string;
  onSelectLocality: (id: string) => void;
  onNavigate: (section: AppSectionId) => void;
}

const PRESET_MATCHUPS: [string, string, string][] = [
  ['kharadi', 'hinjewadi', 'East vs West IT Giants'],
  ['kothrud', 'baner', 'Established Core vs High-Rise Belt'],
  ['wagholi', 'hadapsar', 'East Peri-Urban vs Township Anchor'],
  ['viman-nagar', 'aundh', 'Airport Hub vs Prestige Enclave'],
];

interface ComparisonRow {
  label: string;
  sublabel: string;
  valueA: string;
  valueB: string;
  numA: number | null;
  numB: number | null;
  betterWhen: 'higher' | 'lower';
  unitNote?: string;
}

function getPriceGapPct(loc: PuneLocality): number {
  return Number(
    (
      ((loc.valuation.typicalAskingPerSqft - loc.valuation.fairPricePerSqft) /
        Math.max(1, loc.valuation.fairPricePerSqft)) *
      100
    ).toFixed(1)
  );
}

export const AreaComparison: React.FC<AreaComparisonProps> = ({
  localities,
  initialPrimaryId,
  onSelectLocality,
  onNavigate,
}) => {
  const defaultB = useMemo(() => {
    const candidate =
      localities.find((l) => l.id === 'hinjewadi' && l.id !== initialPrimaryId) ??
      localities.find((l) => l.id !== initialPrimaryId) ??
      localities[0];
    return candidate?.id ?? initialPrimaryId;
  }, [localities, initialPrimaryId]);

  const [locAId, setLocAId] = useState<string>(initialPrimaryId);
  const [locBId, setLocBId] = useState<string>(defaultB);

  const locA = localities.find((l) => l.id === locAId) ?? localities[0];
  const locB = localities.find((l) => l.id === locBId) ?? localities[1] ?? localities[0];

  const handleSwap = () => {
    setLocAId(locB.id);
    setLocBId(locA.id);
  };

  const verdictA = deriveLocalityVerdict(locA);
  const verdictB = deriveLocalityVerdict(locB);

  // Compute transparent Homebuyer & Investor head-to-head winner scores
  const analysis = useMemo(() => {
    const gapA = getPriceGapPct(locA);
    const gapB = getPriceGapPct(locB);

    // Homebuyer score prioritizes AHP safety, low water stress, cleaner AQI, Metro/school proximity
    const metroA = locA.liveTelemetry?.avgMetroKm ?? 5.0;
    const metroB = locB.liveTelemetry?.avgMetroKm ?? 5.0;
    const schoolA = locA.liveTelemetry?.avgSchoolKm ?? 4.0;
    const schoolB = locB.liveTelemetry?.avgSchoolKm ?? 4.0;

    const hbScoreA =
      locA.investmentSafetyIndex * 0.45 +
      (100 - locA.water.waterStressScore) * 0.35 +
      Math.max(0, 100 - locA.environment.aqiAnnualAvg * 0.6) * 0.1 +
      Math.max(0, 100 - (metroA + schoolA) * 5) * 0.1;

    const hbScoreB =
      locB.investmentSafetyIndex * 0.45 +
      (100 - locB.water.waterStressScore) * 0.35 +
      Math.max(0, 100 - locB.environment.aqiAnnualAvg * 0.6) * 0.1 +
      Math.max(0, 100 - (metroB + schoolB) * 5) * 0.1;

    const homebuyerWinner = hbScoreA >= hbScoreB ? locA : locB;
    const homebuyerRunner = hbScoreA >= hbScoreB ? locB : locA;

    // Investor score balances fair-value pricing discipline, IT park + upcoming Line 3 proximity, and water resilience
    const itA = locA.liveTelemetry?.avgItParkKm ?? 4.0;
    const itB = locB.liveTelemetry?.avgItParkKm ?? 4.0;
    const upMetroA = locA.liveTelemetry?.avgUpcomingMetroKm ?? 5.0;
    const upMetroB = locB.liveTelemetry?.avgUpcomingMetroKm ?? 5.0;

    const invScoreA =
      (50 - gapA * 2.5) * 0.4 +
      Math.max(0, 100 - (itA + upMetroA) * 5) * 0.3 +
      (100 - locA.water.waterStressScore) * 0.3;

    const invScoreB =
      (50 - gapB * 2.5) * 0.4 +
      Math.max(0, 100 - (itB + upMetroB) * 5) * 0.3 +
      (100 - locB.water.waterStressScore) * 0.3;

    const investorWinner = invScoreA >= invScoreB ? locA : locB;
    const investorRunner = invScoreA >= invScoreB ? locB : locA;

    const waterDiff = Math.abs(locA.water.waterStressScore - locB.water.waterStressScore);
    const saferWater = locA.water.waterStressScore <= locB.water.waterStressScore ? locA : locB;

    const fairDiffPct = Math.round(
      (Math.abs(locA.valuation.fairPricePerSqft - locB.valuation.fairPricePerSqft) /
        Math.max(1, Math.min(locA.valuation.fairPricePerSqft, locB.valuation.fairPricePerSqft))) *
        100
    );
    const lowerCost =
      locA.valuation.fairPricePerSqft <= locB.valuation.fairPricePerSqft ? locA : locB;

    return {
      gapA,
      gapB,
      homebuyerWinner,
      homebuyerRunner,
      investorWinner,
      investorRunner,
      saferWater,
      waterDiff,
      lowerCost,
      fairDiffPct,
    };
  }, [locA, locB]);

  const radarData = useMemo(() => {
    const shortLabels: Record<string, string> = {
      waterStress: 'Water Safety',
      floodRisk: 'Flood Buffer',
      airQuality: 'Air Quality',
      seismicRisk: 'Seismic',
      rainfallExtreme: 'Rainfall',
      landslideRisk: 'Landslide',
    };
    return locA.hazards.map((h, i) => ({
      dimension: shortLabels[h.id] ?? h.label,
      [locA.name]: Math.round(h.safetySubscore),
      [locB.name]: Math.round(locB.hazards[i]?.safetySubscore ?? 70),
    }));
  }, [locA, locB]);

  const normalizedBars = useMemo(() => {
    return [
      {
        metric: 'AHP Safety',
        [locA.name]: Math.round(locA.investmentSafetyIndex),
        [locB.name]: Math.round(locB.investmentSafetyIndex),
      },
      {
        metric: 'Aquifer Resilience',
        [locA.name]: Math.round(100 - locA.water.waterStressScore),
        [locB.name]: Math.round(100 - locB.water.waterStressScore),
      },
      {
        metric: 'Flood Buffer',
        [locA.name]: Math.round(locA.hazards.find((h) => h.id === 'floodRisk')?.safetySubscore ?? 75),
        [locB.name]: Math.round(locB.hazards.find((h) => h.id === 'floodRisk')?.safetySubscore ?? 75),
      },
      {
        metric: 'Air Quality Score',
        [locA.name]: Math.round(locA.hazards.find((h) => h.id === 'airQuality')?.safetySubscore ?? 70),
        [locB.name]: Math.round(locB.hazards.find((h) => h.id === 'airQuality')?.safetySubscore ?? 70),
      },
    ];
  }, [locA, locB]);

  const rows: ComparisonRow[] = useMemo(() => {
    const tA = locA.liveTelemetry;
    const tB = locB.liveTelemetry;
    const gapA = getPriceGapPct(locA);
    const gapB = getPriceGapPct(locB);

    const aqi2030A = locA.environment.aqiForecast[locA.environment.aqiForecast.length - 1]?.projected ?? locA.environment.aqiAnnualAvg;
    const aqi2030B = locB.environment.aqiForecast[locB.environment.aqiForecast.length - 1]?.projected ?? locB.environment.aqiAnnualAvg;
    const gw2030A = locA.water.forecastMbgl[locA.water.forecastMbgl.length - 1]?.projected ?? locA.water.preMonsoonMbgl;
    const gw2030B = locB.water.forecastMbgl[locB.water.forecastMbgl.length - 1]?.projected ?? locB.water.preMonsoonMbgl;

    return [
      {
        label: 'AHP Investment Safety Index',
        sublabel: 'Weighted 6-hazard composite (higher is safer)',
        valueA: `${locA.investmentSafetyIndex}/100`,
        valueB: `${locB.investmentSafetyIndex}/100`,
        numA: locA.investmentSafetyIndex,
        numB: locB.investmentSafetyIndex,
        betterWhen: 'higher',
      },
      {
        label: 'Calibrated IDW Water Stress',
        sublabel: 'CGWB pre-monsoon + drawdown composite (lower is safer)',
        valueA: `${locA.water.waterStressScore}/100 (${locA.water.cgwbCategory})`,
        valueB: `${locB.water.waterStressScore}/100 (${locB.water.cgwbCategory})`,
        numA: locA.water.waterStressScore,
        numB: locB.water.waterStressScore,
        betterWhen: 'lower',
      },
      {
        label: 'Groundwater Depth & Trend',
        sublabel: 'Pre-monsoon depth below ground level',
        valueA: `${locA.water.preMonsoonMbgl}m (${tA ? `${tA.avgDepletionRateM >= 0 ? '+' : ''}${tA.avgDepletionRateM}m` : `${locA.water.annualDrawdownMYr}m`})`,
        valueB: `${locB.water.preMonsoonMbgl}m (${tB ? `${tB.avgDepletionRateM >= 0 ? '+' : ''}${tB.avgDepletionRateM}m` : `${locB.water.annualDrawdownMYr}m`})`,
        numA: locA.water.preMonsoonMbgl,
        numB: locB.water.preMonsoonMbgl,
        betterWhen: 'lower',
      },
      {
        label: 'Ambient Air Quality (AQI)',
        sublabel: 'IDW MPCB station average (clean years)',
        valueA: `${locA.environment.aqiAnnualAvg} AQI (2030: ~${Math.round(aqi2030A)})`,
        valueB: `${locB.environment.aqiAnnualAvg} AQI (2030: ~${Math.round(aqi2030B)})`,
        numA: locA.environment.aqiAnnualAvg,
        numB: locB.environment.aqiAnnualAvg,
        betterWhen: 'lower',
      },
      {
        label: 'River Channel Flood Buffer',
        sublabel: 'Distance to nearest Mula/Mutha/Pavana channel (farther is safer)',
        valueA: `${locA.environment.riverProximityKm} km`,
        valueB: `${locB.environment.riverProximityKm} km`,
        numA: locA.environment.riverProximityKm,
        numB: locB.environment.riverProximityKm,
        betterWhen: 'higher',
      },
      {
        label: 'XGBoost Fair Value Benchmark',
        sublabel: 'Median AI fair market estimate per sq.ft.',
        valueA: `₹${locA.valuation.fairPricePerSqft.toLocaleString('en-IN')}/sq.ft`,
        valueB: `₹${locB.valuation.fairPricePerSqft.toLocaleString('en-IN')}/sq.ft`,
        numA: locA.valuation.fairPricePerSqft,
        numB: locB.valuation.fairPricePerSqft,
        betterWhen: 'lower',
      },
      {
        label: 'Asking vs Fair Price Gap',
        sublabel: 'Listing ask premium or discount vs model fair value',
        valueA: `${gapA >= 0 ? '+' : ''}${gapA}% (Ask ₹${locA.valuation.typicalAskingPerSqft.toLocaleString('en-IN')})`,
        valueB: `${gapB >= 0 ? '+' : ''}${gapB}% (Ask ₹${locB.valuation.typicalAskingPerSqft.toLocaleString('en-IN')})`,
        numA: gapA,
        numB: gapB,
        betterWhen: 'lower',
      },
      {
        label: 'Operational Metro Access',
        sublabel: 'Mean distance across tracked properties',
        valueA: tA ? `${tA.avgMetroKm} km` : 'Requires API',
        valueB: tB ? `${tB.avgMetroKm} km` : 'Requires API',
        numA: tA ? tA.avgMetroKm : null,
        numB: tB ? tB.avgMetroKm : null,
        betterWhen: 'lower',
      },
      {
        label: 'Upcoming Metro Line 3 Reach',
        sublabel: 'Medium-term transit appreciation catalyst',
        valueA: tA ? `${tA.avgUpcomingMetroKm} km` : 'Requires API',
        valueB: tB ? `${tB.avgUpcomingMetroKm} km` : 'Requires API',
        numA: tA ? tA.avgUpcomingMetroKm : null,
        numB: tB ? tB.avgUpcomingMetroKm : null,
        betterWhen: 'lower',
      },
      {
        label: 'IT Park / Employment Commute',
        sublabel: 'Mean distance to nearest major IT park',
        valueA: tA ? `${tA.avgItParkKm} km` : 'Requires API',
        valueB: tB ? `${tB.avgItParkKm} km` : 'Requires API',
        numA: tA ? tA.avgItParkKm : null,
        numB: tB ? tB.avgItParkKm : null,
        betterWhen: 'lower',
      },
      {
        label: 'Schools & Hospital Reach',
        sublabel: 'Average combined distance to top schools & hospitals',
        valueA: tA ? `${tA.avgSchoolKm} km school · ${tA.avgHospitalKm} km hosp` : 'Requires API',
        valueB: tB ? `${tB.avgSchoolKm} km school · ${tB.avgHospitalKm} km hosp` : 'Requires API',
        numA: tA ? tA.avgSchoolKm + tA.avgHospitalKm : null,
        numB: tB ? tB.avgSchoolKm + tB.avgHospitalKm : null,
        betterWhen: 'lower',
      },
      {
        label: '2030 OLS Groundwater Depth',
        sublabel: 'Linear trend projection to 2030',
        valueA: `${gw2030A} m bgl`,
        valueB: `${gw2030B} m bgl`,
        numA: gw2030A,
        numB: gw2030B,
        betterWhen: 'lower',
      },
    ];
  }, [locA, locB]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <span className="eyebrow">HEAD-TO-HEAD LOCALITY INTELLIGENCE</span>
          <h1 className="font-display text-4xl sm:text-5xl text-deep-ink mt-2">
            COMPARE PUNE AREAS.
          </h1>
          <p className="text-sm text-deep-ink/70 mt-2 max-w-2xl">
            Contrast any two Pune pilot localities side by side across AHP safety, IDW groundwater
            resilience, river flood exposure, ambient AQI, XGBoost fair pricing, and daily transit convenience.
          </p>
        </div>

        {/* Preset Matchup Pills */}
        <div className="flex flex-wrap gap-1.5">
          {PRESET_MATCHUPS.map(([aId, bId, tag]) => {
            const active = locA.id === aId && locB.id === bId;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setLocAId(aId);
                  setLocBId(bId);
                }}
                className={`px-3 py-1.5 text-[11px] font-mono border rounded-[2px] transition-colors ${
                  active
                    ? 'bg-periwinkle text-white border-periwinkle'
                    : 'bg-[#FAFAF7] text-deep-ink/75 border-hairline hover:border-deep-ink/30'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selector Strip */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center bg-[#FAFAF7] border border-hairline p-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 bg-forest-green inline-block" />
            <span className="eyebrow">AREA A · PRIMARY SERIES</span>
          </div>
          <select
            value={locA.id}
            onChange={(e) => setLocAId(e.target.value)}
            aria-label="Select Area A"
            className="w-full px-3 py-2.5 text-sm font-semibold bg-white border border-deep-ink/20 focus:outline-none focus:border-forest-green"
          >
            {localities.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} — AHP {l.investmentSafetyIndex}/100 · Water Stress {l.water.waterStressScore}
              </option>
            ))}
          </select>
          <p className="text-[11px] font-mono text-deep-ink/55 mt-1.5">
            {locA.wardTag} · Engine Action: {verdictA.actionLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSwap}
          title="Swap Areas"
          className="justify-self-center p-2.5 border border-hairline bg-white hover:bg-mist-grey/30 text-deep-ink transition-colors"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>

        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 bg-periwinkle inline-block" />
            <span className="eyebrow">AREA B · COMPARISON SERIES</span>
          </div>
          <select
            value={locB.id}
            onChange={(e) => setLocBId(e.target.value)}
            aria-label="Select Area B"
            className="w-full px-3 py-2.5 text-sm font-semibold bg-white border border-deep-ink/20 focus:outline-none focus:border-periwinkle"
          >
            {localities.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} — AHP {l.investmentSafetyIndex}/100 · Water Stress {l.water.waterStressScore}
              </option>
            ))}
          </select>
          <p className="text-[11px] font-mono text-deep-ink/55 mt-1.5">
            {locB.wardTag} · Engine Action: {verdictB.actionLabel}
          </p>
        </div>
      </div>

      {/* Head-to-Head Final Engine Decision */}
      <div className="border border-periwinkle/30 bg-[#F4F5FB] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-deep-ink/10">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-periwinkle" />
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-periwinkle font-semibold">
              HEAD-TO-HEAD ENGINE RECOMMENDATION
            </span>
          </div>
          <span className="text-[11px] font-mono text-deep-ink/60">
            {locA.name} vs {locB.name}
          </span>
        </div>

        <p className="text-sm text-deep-ink/85 leading-relaxed mt-4 max-w-4xl">
          On pure environmental resilience, <strong className="text-deep-ink">{analysis.saferWater.name}</strong> holds a{' '}
          {analysis.waterDiff}-point groundwater stress advantage ({analysis.saferWater.water.waterStressScore}/100), while{' '}
          <strong className="text-deep-ink">{analysis.lowerCost.name}</strong> enters roughly {analysis.fairDiffPct}% lower on median fair value per sq.ft.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div className="bg-[#FAFAF7] border border-hairline p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-forest-green font-semibold">
                <Home className="w-3.5 h-3.5" />
                Better For Homebuyers
              </span>
              <span className="px-2 py-0.5 text-[10px] font-mono bg-forest-green text-white rounded-[2px]">
                {analysis.homebuyerWinner.name.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-deep-ink/80 leading-relaxed">
              <strong>{analysis.homebuyerWinner.name}</strong> edges ahead of {analysis.homebuyerRunner.name} for owner-occupiers thanks to{' '}
              {analysis.homebuyerWinner.investmentSafetyIndex}/100 AHP safety,{' '}
              {analysis.homebuyerWinner.water.waterStressScore}/100 calibrated water stress, and {analysis.homebuyerWinner.water.cgwbCategory.toLowerCase()} basin supply.
            </p>
          </div>

          <div className="bg-[#FAFAF7] border border-hairline p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-periwinkle font-semibold">
                <Briefcase className="w-3.5 h-3.5" />
                Better For Value & Investors
              </span>
              <span className="px-2 py-0.5 text-[10px] font-mono bg-periwinkle text-white rounded-[2px]">
                {analysis.investorWinner.name.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-deep-ink/80 leading-relaxed">
              <strong>{analysis.investorWinner.name}</strong> ranks stronger over {analysis.investorRunner.name} on combined entry discipline (fair value ₹
              {analysis.investorWinner.valuation.fairPricePerSqft.toLocaleString('en-IN')}/sq.ft), employment proximity, and carrying resilience.
            </p>
          </div>
        </div>
      </div>

      {/* Synchronized Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 editorial-card p-6">
          <span className="eyebrow">6-DIMENSION HAZARD PROFILE</span>
          <h3 className="font-display text-2xl text-deep-ink mt-1">
            OVERLAPPING SAFETY RADAR
          </h3>
          <p className="text-xs text-deep-ink/60 mt-1 mb-3">
            Higher outer-ring radius = safer hazard subscore (0–100). Green = {locA.name}; Periwinkle = {locB.name}.
          </p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="72%">
                <PolarGrid stroke="rgba(32,41,35,0.12)" />
                <PolarAngleAxis dataKey="dimension" tick={{ fill: '#202923', fontSize: 11 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar
                  name={locA.name}
                  dataKey={locA.name}
                  stroke="#356B50"
                  fill="#356B50"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Radar
                  name={locB.name}
                  dataKey={locB.name}
                  stroke="#5B6AD0"
                  fill="#5B6AD0"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 editorial-card p-6">
          <span className="eyebrow">CORE RESILIENCE COMPARISON</span>
          <h3 className="font-display text-2xl text-deep-ink mt-1">
            NORMALIZED SAFETY SUBSCORES
          </h3>
          <p className="text-xs text-deep-ink/60 mt-1 mb-3">
            Direct side-by-side scores (higher bar indicates safer / stronger performance).
          </p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={normalizedBars} layout="vertical" margin={{ left: 20, right: 20, top: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,41,35,0.08)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="metric" width={115} tick={{ fontSize: 11, fill: '#202923' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey={locA.name} fill="#356B50" barSize={14} radius={[0, 2, 2, 0]} />
                <Bar dataKey={locB.name} fill="#5B6AD0" barSize={14} radius={[0, 2, 2, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Comparison Matrix */}
      <div className="editorial-card overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="eyebrow">METRIC-BY-METRIC AUDIT</span>
            <h3 className="font-display text-2xl text-deep-ink mt-1">
              FULL ENVIRONMENTAL, PRICING & TRANSIT MATRIX
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectLocality(locA.id);
                onNavigate('reports');
              }}
              className="btn-editorial btn-editorial-secondary text-xs py-1.5 px-3"
            >
              Inspect {locA.name} Brief
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectLocality(locB.id);
                onNavigate('reports');
              }}
              className="btn-editorial btn-editorial-primary text-xs py-1.5 px-3"
            >
              Inspect {locB.name} Brief
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-mist-grey/25 border-b border-hairline text-[10px] font-mono uppercase tracking-widest text-deep-ink/60">
                <th className="py-3 px-5">Indicator</th>
                <th className="py-3 px-4 text-forest-green">{locA.name}</th>
                <th className="py-3 px-4 text-periwinkle">{locB.name}</th>
                <th className="py-3 px-5 text-right">Advantage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-xs">
              {rows.map((r) => {
                let winner: string | null = null;
                if (r.numA !== null && r.numB !== null && Math.abs(r.numA - r.numB) > 1e-6) {
                  const aWins = r.betterWhen === 'higher' ? r.numA > r.numB : r.numA < r.numB;
                  winner = aWins ? locA.name : locB.name;
                } else if (r.numA !== null && r.numB !== null) {
                  winner = 'Tie';
                }

                return (
                  <tr key={r.label} className="hover:bg-mist-grey/10 transition-colors">
                    <td className="py-3 px-5">
                      <p className="font-semibold text-deep-ink">{r.label}</p>
                      <p className="text-[11px] text-deep-ink/55">{r.sublabel}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-deep-ink">{r.valueA}</td>
                    <td className="py-3 px-4 font-mono text-deep-ink">{r.valueB}</td>
                    <td className="py-3 px-5 text-right">
                      {winner === 'Tie' ? (
                        <span className="px-2 py-0.5 text-[10px] font-mono bg-mist-grey/50 text-deep-ink/70 rounded-[2px]">
                          EVEN
                        </span>
                      ) : winner ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-semibold rounded-[2px] ${
                            winner === locA.name
                              ? 'bg-forest-green/12 text-forest-green border border-forest-green/25'
                              : 'bg-periwinkle/12 text-periwinkle border border-periwinkle/25'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {winner}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-deep-ink/40 inline-flex items-center gap-1">
                          <Droplets className="w-3 h-3" /> Live API
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
