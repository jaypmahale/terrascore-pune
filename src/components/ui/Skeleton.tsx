import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export const GeoSkeleton: React.FC<{ label?: string; className?: string }> = ({
  label = 'Calibrating geospatial layers...',
  className = '',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative overflow-hidden border border-hairline bg-[#FAFAF7] p-6 ${className}`}
    >
      <div className="flex items-center justify-between mb-5">
        <div className="h-3 w-36 bg-mist-grey animate-pulse" />
        <div className="h-3 w-20 bg-mist-grey animate-pulse" />
      </div>
      {/* Topographic scanline bar */}
      <div className="relative h-28 bg-mist-grey/45 border border-hairline overflow-hidden mb-4">
        <div className="absolute inset-0 bg-cartographic-grid opacity-60" />
        <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-forest-green/15 to-transparent animate-[pulse_1.8s_ease-in-out_infinite]" />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-mono text-[11px] tracking-[0.15em] uppercase text-deep-ink/65">
            {label}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="h-8 bg-mist-grey/70 animate-pulse" />
        <div className="h-8 bg-mist-grey/70 animate-pulse" />
        <div className="h-8 bg-mist-grey/70 animate-pulse" />
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  variant?: 'error' | 'empty';
  onRetry?: () => void;
}> = ({ title, description, variant = 'empty', onRetry }) => {
  return (
    <div className="border border-hairline bg-[#FAFAF7] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div
          className={`mt-0.5 p-2 border ${
            variant === 'error'
              ? 'border-muted-coral/40 bg-muted-coral/10 text-muted-coral'
              : 'border-hairline bg-mist-grey/50 text-deep-ink/70'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div>
          <h4 className="font-sans font-bold text-sm text-deep-ink">{title}</h4>
          <p className="text-xs text-deep-ink/70 mt-1 max-w-xl leading-relaxed">{description}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </span>
        </Button>
      )}
    </div>
  );
};
