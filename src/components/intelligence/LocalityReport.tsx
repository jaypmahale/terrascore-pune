import React from 'react';
import {
  Activity,
  CloudRain,
  Compass,
  Mountain,
  Shield,
  Waves,
  Wind,
} from 'lucide-react';
import type { AppSectionId, PuneLocality, PunePropertyItem } from '../../types/terrascore';
import { Button } from '../ui/Button';
import { ChamferCard } from '../ui/ChamferCard';
import { DataBadge } from '../ui/DataBadge';
import { EngineVerdictBanner, deriveLocalityVerdict } from '../ui/EngineVerdictBanner';
import { SectionHeading } from '../ui/SectionHeading';
import { InvestmentSafetyIndex } from './InvestmentSafetyIndex';
import { MapExplorer } from '../maps/MapExplorer';

interface LocalityReportProps {
  locality: PuneLocality;
  allLocalities: PuneLocality[];
  onSelectLocality: (id: string) => void;
  onNavigate: (section: AppSectionId) => void;
  wardsGeoJson?: GeoJSON.FeatureCollection | null;
  liveProperties?: PunePropertyItem[];
}

export const LocalityReport: React.FC<LocalityReportProps> = ({
  locality,
  allLocalities,
  onSelectLocality,
  onNavigate,
  wardsGeoJson = null,
  liveProperties = [],
}) => {
  const env = locality.environment;

  const environmentalCards = [
    {
      icon: Activity,
      label: 'Seismic & Tectonic Context',
      value: env.seismicZone,
      detail: 'Uniform across Pune district per BIS IS 1893:2016.',
      accent: 'text-dusty-blue',
    },
    {
      icon: Wind,
      label: 'Air Quality Index (AQI)',
      value: `${env.aqiAnnualAvg} Annual Avg`,
      detail: `Winter inversion peaks near ${env.aqiWinterPeak} AQI (AQICN/MPCB proxy).`,
      accent: env.aqiAnnualAvg > 105 ? 'text-muted-coral' : 'text-forest-green',
    },
    {
      icon: CloudRain,
      label: 'Monsoon Rainfall Climatology',
      value: `${env.annualRainfallMm} mm / yr`,
      detail: 'Western Ghats rain-shadow gradient reduces eastwards toward Wagholi.',
      accent: 'text-dusty-blue',
    },
    {
      icon: Waves,
      label: 'Flood & River Proximity',
      value: env.floodZoneStatus,
      detail: `${env.riverProximityKm} km to nearest major Mula/Mutha/Pavana channel.`,
      accent: env.floodZoneStatus.startsWith('High') || env.floodZoneStatus.startsWith('Elevated')
        ? 'text-muted-coral'
        : 'text-forest-green',
    },
    {
      icon: Compass,
      label: 'Cyclone Exposure',
      value: env.cycloneStatus,
      detail: 'Inland elevation (~560m MSL) shields from coastal storm surge.',
      accent: 'text-forest-green',
    },
    {
      icon: Mountain,
      label: 'Slope & Landslide Risk',
      value: env.landslideExposure,
      detail: `Terrain elevation ${env.elevationM}m MSL · GSI susceptibility proxy.`,
      accent: env.landslideExposure === 'Moderate' ? 'text-soft-ochre' : 'text-forest-green',
    },
  ];

  return (
    <div className="space-y-10">
      <SectionHeading
        eyebrow={`${locality.wardTag} · LOCATION & ENVIRONMENTAL INTELLIGENCE`}
        title={`${locality.name.toUpperCase()} PROFILE`}
        accentWord={locality.name.toUpperCase()}
        asideNote={locality.summary}
      />

      {/* Quick Locality Pill Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {allLocalities.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => onSelectLocality(loc.id)}
              className={`px-3 py-1.5 text-xs font-semibold border transition-all rounded-[2px] ${
                loc.id === locality.id
                  ? 'bg-forest-green text-white border-forest-green'
                  : 'bg-[#FAFAF7] text-deep-ink/75 border-hairline hover:border-deep-ink/30'
              }`}
            >
              {loc.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => onNavigate('compare')}>
            Compare Areas
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('water')}>
            Deep-Dive Water
          </Button>
          <Button variant="primary" size="sm" showArrow onClick={() => onNavigate('reports')}>
            Investment Brief
          </Button>
        </div>
      </div>

      {/* Prominent Final Engine Answer for Locality Lookup */}
      <EngineVerdictBanner
        verdict={deriveLocalityVerdict(locality)}
        contextBadge={`TERRASCORE ENGINE ANSWER · ${locality.name.toUpperCase()}`}
        onActionClick={() => onNavigate('compare')}
        actionButtonLabel="Compare With Another Area"
      />

      {/* AHP Investment Safety Index & 6-Axis Radar */}
      <InvestmentSafetyIndex locality={locality} allLocalities={allLocalities} />

      {/* Environmental Risk Analytics + Contextual Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {environmentalCards.map((card) => {
            const Icon = card.icon;
            return (
              <ChamferCard key={card.label} hoverable className="p-5">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="eyebrow-label">{card.label}</span>
                  <Icon className={`w-4 h-4 ${card.accent}`} />
                </div>
                <div className="font-sans font-extrabold text-base text-deep-ink">
                  {card.value}
                </div>
                <p className="text-xs text-deep-ink/70 mt-1.5 leading-relaxed">{card.detail}</p>
              </ChamferCard>
            );
          })}
        </div>

        <div className="lg:col-span-5">
          <ChamferCard className="p-4 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="eyebrow-label">LOCALITY SPATIAL CONTEXT</span>
              <span className="font-mono text-[10px] text-deep-ink/55">
                {locality.coordinates[1].toFixed(4)}° N, {locality.coordinates[0].toFixed(4)}° E
              </span>
            </div>
            <MapExplorer
              localities={allLocalities}
              selectedLocalityId={locality.id}
              onSelectLocality={onSelectLocality}
              heightClass="h-80 lg:h-[340px]"
              initialOverlay="flood_risk"
              showSearchInMap={false}
              wardsGeoJson={wardsGeoJson}
              liveProperties={liveProperties}
            />
          </ChamferCard>
        </div>
      </div>

      {/* Data Freshness, Confidence & Sources Attribution */}
      <ChamferCard className="p-6 bg-[#E9ECF7] border-periwinkle/30">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-periwinkle-deep" />
            <h3 className="font-condensed-heading text-xl text-deep-ink">
              DATA FRESHNESS, CONFIDENCE & SOURCES
            </h3>
          </div>
          <DataBadge status={locality.dataStatus} lastUpdated={locality.lastUpdated} />
        </div>

        <p className="text-xs text-deep-ink/80 leading-relaxed mb-4">
          {locality.dataQualityNote}
        </p>

        <div className="flex flex-wrap gap-2">
          {locality.sources.map((src) => (
            <span
              key={src}
              className="px-2.5 py-1 bg-[#FAFAF7] border border-periwinkle/30 text-[11px] font-mono text-periwinkle-deep"
            >
              {src}
            </span>
          ))}
        </div>
      </ChamferCard>
    </div>
  );
};
