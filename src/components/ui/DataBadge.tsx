import React from 'react';
import type { DataIntegrityStatus } from '../../types/terrascore';

interface DataBadgeProps {
  status?: DataIntegrityStatus | 'ILLUSTRATIVE' | 'ROADMAP';
  label?: string;
  lastUpdated?: string;
}

export const DataBadge: React.FC<DataBadgeProps> = ({
  status = 'DEMO_DATASET',
  label,
  lastUpdated,
}) => {
  const styles: Record<string, string> = {
    DEMO_DATASET: 'bg-mist-grey/75 text-deep-ink border-deep-ink/15',
    SIMULATED_MODEL: 'bg-soft-ochre/15 text-[#7A6332] border-soft-ochre/40',
    ILLUSTRATIVE: 'bg-dusty-blue/15 text-[#3F5965] border-dusty-blue/35',
    ROADMAP: 'bg-muted-lavender/15 text-[#55526B] border-muted-lavender/35',
    LIVE_API: 'bg-forest-green/12 text-forest-green border-forest-green/35',
  };

  const defaultLabels: Record<string, string> = {
    DEMO_DATASET: 'DEMO DATA',
    SIMULATED_MODEL: 'SIMULATED MODEL',
    ILLUSTRATIVE: 'ILLUSTRATIVE',
    ROADMAP: 'PLANNED CAPABILITY',
    LIVE_API: 'LIVE API',
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-mono font-semibold tracking-[0.12em] uppercase border rounded-[2px] ${styles[status]}`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            status === 'LIVE_API'
              ? 'bg-forest-green'
              : status === 'SIMULATED_MODEL'
                ? 'bg-soft-ochre'
                : status === 'ILLUSTRATIVE'
                  ? 'bg-dusty-blue'
                  : 'bg-deep-ink/50'
          }`}
        />
        {label ?? defaultLabels[status]}
      </span>
      {lastUpdated && (
        <span className="text-[11px] font-mono text-deep-ink/55">{lastUpdated}</span>
      )}
    </div>
  );
};
