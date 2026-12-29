import React from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, TrendingUp } from 'lucide-react';
import type { PuneLocality } from '../../types/terrascore';
import { ChamferCard } from '../ui/ChamferCard';
import { DataBadge } from '../ui/DataBadge';
import { SectionHeading } from '../ui/SectionHeading';

interface FutureOutlookProps {
  locality: PuneLocality;
}

export const FutureOutlook: React.FC<FutureOutlookProps> = ({ locality }) => {
  const aqiCombined = [
    ...locality.environment.aqiHistory.map((h) => ({
      year: h.year,
      historical: h.aqi,
    })),
    ...locality.environment.aqiForecast.map((f) => ({
      year: f.year,
      projected: f.projected,
      upper95: f.upper95,
      lower95: f.lower95,
    })),
  ];

  const gwCombined = [
    ...locality.water.historicalMbgl.map((h) => ({
      year: h.year,
      historical: h.preMonsoon,
    })),
    ...locality.water.forecastMbgl.map((f) => ({
      year: f.year,
      projected: f.projected,
      upper95: f.upper95,
      lower95: f.lower95,
    })),
  ];

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="OLS TREND FORECASTING & CONFIDENCE BANDS (2020–2030)"
        title="WHERE IS THIS LOCATION HEADED?"
        accentWord="HEADED?"
        asideNote="Historical trajectories extended via Ordinary Least Squares (OLS) with 95% confidence intervals. Projections are non-deterministic baselines, not guaranteed outcomes."
      />

      {/* Methodological Notice */}
      <ChamferCard tone="mist" className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-deep-ink/80">
          <AlertCircle className="w-4 h-4 text-soft-ochre shrink-0 mt-0.5" />
          <span>
            <strong>Interpretation Caveat:</strong> Shaded ochre intervals represent 95% OLS statistical uncertainty under current extraction and urbanization rates. Policy shifts (e.g., Bhama Askhed water commissioning or clean-air regulations) can alter these paths.
          </span>
        </div>
        <DataBadge
          status={locality.dataStatus === 'LIVE_API' ? 'LIVE_API' : 'SIMULATED_MODEL'}
          label={
            locality.dataStatus === 'LIVE_API'
              ? 'OLS FROM BACKEND CSVS'
              : 'OLS PROJECTION (DEMO)'
          }
        />
      </ChamferCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Water Stress Forecast */}
        <ChamferCard chamfer className="p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <span className="eyebrow-label">COMPOSITE WATER STRESS OUTLOOK</span>
              <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                {locality.name.toUpperCase()} · WATER STRESS INDEX
              </h3>
            </div>
            <TrendingUp className="w-5 h-5 text-soft-ochre" />
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={locality.waterStressForecast} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,41,35,0.08)" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#202923' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#202923' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: 'rgba(32,41,35,0.15)',
                    fontSize: '11px',
                  }}
                />
                <ReferenceLine x={2025} stroke="#8B9B8D" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="upper95"
                  stroke="none"
                  fill="#B69B61"
                  fillOpacity={0.20}
                  name="Upper 95% CI"
                />
                <Line
                  type="monotone"
                  dataKey="historical"
                  stroke="#356B50"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#356B50' }}
                  name="Historical Stress (0-100)"
                />
                <Line
                  type="monotone"
                  dataKey="projected"
                  stroke="#B69B61"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: '#B69B61' }}
                  name="OLS Projected Stress"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <p className="text-xs text-deep-ink/70 mt-3 leading-relaxed">
            {locality.brief.waterOutlookSummary}
          </p>
        </ChamferCard>

        {/* AQI Forecast */}
        <ChamferCard chamfer className="p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <span className="eyebrow-label">AIR QUALITY TRAJECTORY</span>
              <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                {locality.name.toUpperCase()} · ANNUAL AVG AQI
              </h3>
            </div>
            <span className="px-2.5 py-1 border border-periwinkle/45 bg-periwinkle/15 font-mono text-[11px] text-periwinkle-deep font-semibold">
              2025: {locality.environment.aqiAnnualAvg} AQI
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={aqiCombined} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,41,35,0.08)" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#202923' }} />
                <YAxis domain={[40, 'auto']} tick={{ fontSize: 11, fill: '#202923' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: 'rgba(32,41,35,0.15)',
                    fontSize: '11px',
                  }}
                />
                <ReferenceLine x={2025} stroke="#8B9B8D" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="upper95"
                  stroke="none"
                  fill="#B69B61"
                  fillOpacity={0.20}
                  name="Upper 95% CI"
                />
                <Area
                  type="monotone"
                  dataKey="historical"
                  stroke="none"
                  fill="#5B6AD0"
                  fillOpacity={0.14}
                  name="Observed AQI Band"
                />
                <Line
                  type="monotone"
                  dataKey="historical"
                  stroke="#5B6AD0"
                  strokeWidth={3}
                  dot={{ r: 4.5, fill: '#5B6AD0' }}
                  name="Historical Annual AQI"
                />
                <Line
                  type="monotone"
                  dataKey="projected"
                  stroke="#B69B61"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: '#B69B61' }}
                  name="OLS Projected AQI"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <p className="text-xs text-deep-ink/70 mt-3 leading-relaxed">
            Winter inversion peaks currently reach ~{locality.environment.aqiWinterPeak} AQI. Construction intensity and arterial freight load drive corridor variance.
          </p>
        </ChamferCard>

        {/* Groundwater Depth 2020-2030 Comparison */}
        <ChamferCard className="lg:col-span-2 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <span className="eyebrow-label">PRE-MONSOON WATER TABLE DEPTH OUTLOOK (2020–2030)</span>
              <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                AQUIFER DRAWDOWN CONTINUITY (METERS BELOW GROUND)
              </h3>
            </div>
            <span className="font-mono text-xs text-deep-ink/65">
              Current Rate: {locality.water.annualDrawdownMYr} m/yr
            </span>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={gwCombined} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,41,35,0.08)" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#202923' }} />
                <YAxis reversed domain={[0, 'auto']} tick={{ fontSize: 11, fill: '#202923' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAFAF7',
                    borderColor: 'rgba(32,41,35,0.15)',
                    fontSize: '11px',
                  }}
                />
                <ReferenceLine x={2025} stroke="#8B9B8D" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="upper95"
                  stroke="none"
                  fill="#B66E64"
                  fillOpacity={0.14}
                  name="Deeper 95% Bound"
                />
                <Line
                  type="monotone"
                  dataKey="historical"
                  stroke="#356B50"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#356B50' }}
                  name="Observed Pre-Monsoon (mbgl)"
                />
                <Line
                  type="monotone"
                  dataKey="projected"
                  stroke="#B66E64"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: '#B66E64' }}
                  name="Projected Pre-Monsoon (mbgl)"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChamferCard>
      </div>
    </div>
  );
};
