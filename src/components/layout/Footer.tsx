import React from 'react';
import { DataBadge } from '../ui/DataBadge';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-hairline bg-[#FAFAF7] mt-20 no-print">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-hairline">
          <div className="lg:col-span-5">
            <div className="font-editorial text-2xl tracking-tight text-deep-ink">
              TERRA<span className="text-forest-green">SCORE</span>
            </div>
            <p className="mt-3 text-xs sm:text-sm text-deep-ink/75 max-w-md leading-relaxed">
              Intelligence beneath every address. Scientific environmental hazard evaluation, groundwater stress telemetry, and explainable property valuation for Pune, Maharashtra.
            </p>
            <div className="mt-4">
              <DataBadge status="LIVE_API" label="PUNE_PROJECT BACKEND + BASELINE PROXIES" />
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.15em] text-deep-ink/55 mb-2.5">
                Environmental & Water Sources
              </h4>
              <ul className="space-y-1.5 text-deep-ink/75">
                <li>CGWB & India-WRIS (Groundwater)</li>
                <li>Maharashtra Dynamic GW Reports</li>
                <li>BIS IS 1893 / ISRO / SDMA (Seismic)</li>
                <li>GSI / SDMA (Landslide Context)</li>
              </ul>
            </div>
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.15em] text-deep-ink/55 mb-2.5">
                Climate, Flood & Real Estate
              </h4>
              <ul className="space-y-1.5 text-deep-ink/75">
                <li>AQICN & CPCB (Air Quality)</li>
                <li>IMD Pune (Monsoon Climatology)</li>
                <li>CWC / PMC Floodplain Maps</li>
                <li>Maharashtra IGR & MahaRERA (Planned)</li>
              </ul>
            </div>
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.15em] text-deep-ink/55 mb-2.5">
                Methodology Stack
              </h4>
              <ul className="space-y-1.5 text-deep-ink/75">
                <li>Saaty AHP (1–9, CR &lt; 0.10)</li>
                <li>Hedonic + XGBoost + SHAP</li>
                <li>OLS Trend + 95% Prediction Band</li>
                <li>FastAPI /v1/* Integration Ready</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] font-mono text-deep-ink/55">
          <span>TERRASCORE GEOSPATIAL INTELLIGENCE · PUNE PILOT REGION</span>
          <span>ALL DEMO METRICS LABELLED EXPLICITLY · NOT FINANCIAL OR LEGAL ADVICE</span>
        </div>
      </div>
    </footer>
  );
};
