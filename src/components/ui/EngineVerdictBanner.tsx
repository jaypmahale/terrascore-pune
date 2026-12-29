import React from 'react';
import { CheckCircle2, Compass, ShieldAlert, TrendingUp, Home, Briefcase, ArrowUpRight } from 'lucide-react';
import type { EngineVerdictData, PuneLocality } from '../../types/terrascore';

interface EngineVerdictBannerProps {
  verdict: EngineVerdictData;
  contextBadge?: string;
  onActionClick?: () => void;
  actionButtonLabel?: string;
}

export function deriveLocalityVerdict(locality: PuneLocality): EngineVerdictData {
  if (locality.engineVerdict) return locality.engineVerdict;
  if (locality.brief?.engineVerdict) return locality.brief.engineVerdict;

  const ws = locality.water.waterStressScore;
  const gap = Number(
    (
      ((locality.valuation.typicalAskingPerSqft - locality.valuation.fairPricePerSqft) /
        Math.max(1, locality.valuation.fairPricePerSqft)) *
      100
    ).toFixed(1)
  );
  const safety = locality.investmentSafetyIndex;

  let actionLabel = 'PROCEED WITH DUE DILIGENCE';
  let headline = `Balanced Risk-Reward With Targeted Checks in ${locality.name}`;
  if (safety >= 68 && ws < 45 && Math.abs(gap) <= 4.5) {
    actionLabel = 'PROCEED';
    headline = `Sound Fundamentals & Fair Market Alignment in ${locality.name}`;
  } else if (ws >= 70 || safety < 50) {
    actionLabel = 'HIGH RISK WATCH';
    headline = `Mandatory Water & Flood Safeguards Required in ${locality.name}`;
  } else if (gap > 4.5) {
    actionLabel = 'NEGOTIATE FAIR VALUE';
    headline = `Resilient Geography, Counter Asking Premiums in ${locality.name}`;
  }

  return {
    actionLabel,
    headline,
    summary: `${locality.name} registers an AHP Safety Index of ${safety}/100 and ${ws}/100 water stress, while typical asking quotes run ${gap >= 0 ? '+' : ''}${gap}% against estimated fair value (₹${locality.valuation.fairPricePerSqft.toLocaleString('en-IN')}/sq.ft).`,
    homebuyerNote:
      ws < 45
        ? `Pipeline coverage (${locality.water.pmcPipelineCoveragePct}%) supports steady family living; confirm exact society water hours before booking.`
        : `Verify written tanker/STP capacity and municipal water provisioning during April–May before committing.`,
    investorNote: `Benchmark acquisitions against ₹${locality.valuation.fairPricePerSqft.toLocaleString('en-IN')}/sq.ft (+/- ${locality.valuation.predictionIntervalPct}% model band).`,
    topReasons: [
      `AHP Safety Index sits at ${safety}/100 (${locality.safetyBand}).`,
      `Water stress calibrated at ${ws}/100 (${locality.water.cgwbCategory}).`,
      `Asking vs Fair benchmark divergence: ${gap >= 0 ? '+' : ''}${gap}%.`,
    ],
    ahpSafetyScore: safety,
  };
}

function getToneClasses(actionLabel: string) {
  const upper = actionLabel.toUpperCase();
  if (upper === 'PROCEED') {
    return {
      border: 'border-forest-green/35',
      bg: 'bg-[#F4F8F5]',
      pillBg: 'bg-forest-green text-white',
      iconColor: 'text-forest-green',
      Icon: CheckCircle2,
    };
  }
  if (upper.includes('HIGH RISK') || upper.includes('DEFER')) {
    return {
      border: 'border-muted-coral/40',
      bg: 'bg-[#FAF3F2]',
      pillBg: 'bg-muted-coral text-white',
      iconColor: 'text-muted-coral',
      Icon: ShieldAlert,
    };
  }
  if (upper.includes('NEGOTIATE')) {
    return {
      border: 'border-periwinkle/35',
      bg: 'bg-[#F4F5FB]',
      pillBg: 'bg-periwinkle text-white',
      iconColor: 'text-periwinkle',
      Icon: TrendingUp,
    };
  }
  return {
    border: 'border-soft-ochre/45',
    bg: 'bg-[#FAF7F0]',
    pillBg: 'bg-soft-ochre text-deep-ink',
    iconColor: 'text-soft-ochre',
    Icon: Compass,
  };
}

export const EngineVerdictBanner: React.FC<EngineVerdictBannerProps> = ({
  verdict,
  contextBadge = 'TERRASCORE FINAL ENGINE ANSWER',
  onActionClick,
  actionButtonLabel,
}) => {
  const tone = getToneClasses(verdict.actionLabel);
  const StatusIcon = tone.Icon;

  return (
    <div className={`border ${tone.border} ${tone.bg} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-hairline">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-deep-ink/60">
              {contextBadge}
            </span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider font-semibold rounded-[2px] ${tone.pillBg}`}>
              <StatusIcon className="w-3 h-3" />
              {verdict.actionLabel}
            </span>
          </div>
          <h3 className="font-display text-2xl sm:text-3xl tracking-tight text-deep-ink leading-tight">
            {verdict.headline}
          </h3>
          <p className="text-sm text-deep-ink/80 leading-relaxed">
            {verdict.summary}
          </p>
        </div>

        {onActionClick && actionButtonLabel && (
          <button
            type="button"
            onClick={onActionClick}
            className="btn-editorial btn-editorial-primary text-xs py-2 px-3.5 shrink-0"
          >
            {actionButtonLabel}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
        <div className="bg-[#FAFAF7] border border-hairline p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-deep-ink/55 mb-2">
            <StatusIcon className={`w-3.5 h-3.5 ${tone.iconColor}`} />
            Decision Drivers
          </div>
          <ul className="space-y-1.5">
            {verdict.topReasons.slice(0, 3).map((r) => (
              <li key={r} className="text-xs text-deep-ink/80 leading-snug flex gap-1.5">
                <span className="text-forest-green font-mono">·</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-[#FAFAF7] border border-hairline p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-forest-green mb-2">
            <Home className="w-3.5 h-3.5" />
            Homebuyer Bottom Line
          </div>
          <p className="text-xs text-deep-ink/80 leading-relaxed">
            {verdict.homebuyerNote}
          </p>
        </div>

        <div className="bg-[#FAFAF7] border border-hairline p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-periwinkle mb-2">
            <Briefcase className="w-3.5 h-3.5" />
            Investor Bottom Line
          </div>
          <p className="text-xs text-deep-ink/80 leading-relaxed">
            {verdict.investorNote}
          </p>
        </div>
      </div>
    </div>
  );
};
