import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  GraduationCap,
  HeartPulse,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Mountain,
  Plus,
  RotateCcw,
  Satellite,
  SlidersHorizontal,
  TrainFront,
  Map as MapIcon,
} from 'lucide-react';
import {
  PUNE_BOUNDARY_GEOJSON,
  PUNE_CENTER,
  PUNE_RIVERS_GEOJSON,
  buildLocalitiesPointGeoJson,
  buildLocalitiesPolygonGeoJson,
  buildLocalityNetworkGeoJson,
} from '../../data/puneGeoJson';
import { buildAmenitiesGeoJson, type AmenityCategory } from '../../data/puneAmenities';
import { buildMapStyle } from '../../services/mapConfig';
import { registerTerrascoreMapIcons } from '../../services/mapIcons';
import { fetchOsmBuildingsInBounds, fetchOsmPuneRivers } from '../../services/osmOverpass';
import type {
  MapStyleMode,
  PuneLocality,
  PunePropertyItem,
  RiskOverlayLayer,
} from '../../types/terrascore';
import { DataBadge } from '../ui/DataBadge';
import { LocalitySearch } from '../ui/LocalitySearch';

interface MapExplorerProps {
  localities: PuneLocality[];
  selectedLocalityId: string;
  onSelectLocality: (id: string) => void;
  onOpenReport?: (id: string) => void;
  heightClass?: string;
  initialOverlay?: RiskOverlayLayer;
  showSearchInMap?: boolean;
  wardsGeoJson?: GeoJSON.FeatureCollection | null;
  liveProperties?: PunePropertyItem[];
}

interface OverlayMeta {
  id: RiskOverlayLayer;
  label: string;
  unit: string;
  description: string;
  stops: { label: string; color: string }[];
}

const OVERLAY_META: Record<RiskOverlayLayer, OverlayMeta> = {
  none: {
    id: 'none',
    label: 'Locality Boundaries Only',
    unit: 'AHP Safety Index',
    description: 'Pilot locality footprints and Mula-Mutha river network.',
    stops: [
      { label: 'High Resilience (>=70)', color: '#356B50' },
      { label: 'Moderate (55–69)', color: '#8B9B8D' },
      { label: 'Elevated Watch (<55)', color: '#B66E64' },
    ],
  },
  water_stress: {
    id: 'water_stress',
    label: 'Water Stress Index',
    unit: '0–100 Stress (Higher = More Stressed)',
    description: 'IDW multi-well CGWB depth & depletion composite (n≥5 wells, robust scaled).',
    stops: [
      { label: 'Low (<45)', color: '#356B50' },
      { label: 'Moderate (45–64)', color: '#B69B61' },
      { label: 'Critical (≥65)', color: '#B66E64' },
    ],
  },
  flood_risk: {
    id: 'flood_risk',
    label: 'Flood & Drainage Risk',
    unit: '0–100 Exposure',
    description: 'Derived from Mula-Mutha river distance & IMD peak daily rainfall burst.',
    stops: [
      { label: 'Low (<30)', color: '#8B9B8D' },
      { label: 'Moderate (30–45)', color: '#718D9A' },
      { label: 'Elevated (>45)', color: '#B66E64' },
    ],
  },
  air_quality: {
    id: 'air_quality',
    label: 'Air Quality (AQI)',
    unit: 'MPCB / IITM Station Avg',
    description: 'Spatial join to nearest MPCB/IITM monitoring station (2018–2026 logs).',
    stops: [
      { label: 'Moderate (<90)', color: '#356B50' },
      { label: 'Elevated (90–110)', color: '#B69B61' },
      { label: 'Poor (>110)', color: '#B66E64' },
    ],
  },
  seismic_risk: {
    id: 'seismic_risk',
    label: 'Seismic Context',
    unit: 'BIS IS 1893 Zone III (Baseline Proxy)',
    description: 'Uniform BIS Zone III (Moderate, PGA 0.16g) across Pune Metropolitan Basin.',
    stops: [
      { label: 'Zone III Baseline (0.16g)', color: '#718D9A' },
    ],
  },
  rainfall: {
    id: 'rainfall',
    label: 'Monsoon Rainfall Gradient',
    unit: 'mm / year (IMD RF25 NetCDF)',
    description: 'IMD gridded rainfall climatology & single-day peak burst gradient across Pune.',
    stops: [
      { label: 'Drier East (<810 mm)', color: '#B69B61' },
      { label: 'Balanced (810–940 mm)', color: '#8B9B8D' },
      { label: 'Wetter West (>940 mm)', color: '#718D9A' },
    ],
  },
  landslide: {
    id: 'landslide',
    label: 'Slope & Landslide Exposure',
    unit: '0–100 Susceptibility (Baseline Proxy)',
    description: 'Baseline foothill slope exposure (Katraj hills vs. flat eastern plateau).',
    stops: [
      { label: 'Very Low (<15)', color: '#B7C2B8' },
      { label: 'Low (15–30)', color: '#B69B61' },
      { label: 'Moderate (>30)', color: '#B66E64' },
    ],
  },
};

function getOverlayColorExpression(overlay: RiskOverlayLayer): maplibregl.ExpressionSpecification | string {
  switch (overlay) {
    case 'water_stress':
      return [
        'interpolate',
        ['linear'],
        ['get', 'waterStress'],
        20,
        '#356B50',
        48,
        '#B69B61',
        78,
        '#B66E64',
      ];
    case 'flood_risk':
      return [
        'interpolate',
        ['linear'],
        ['get', 'floodRisk'],
        18,
        '#8B9B8D',
        38,
        '#718D9A',
        55,
        '#B66E64',
      ];
    case 'air_quality':
      return [
        'interpolate',
        ['linear'],
        ['get', 'aqi'],
        80,
        '#356B50',
        100,
        '#B69B61',
        120,
        '#B66E64',
      ];
    case 'seismic_risk':
      return '#718D9A';
    case 'rainfall':
      return [
        'interpolate',
        ['linear'],
        ['get', 'rainfall'],
        650,
        '#B69B61',
        760,
        '#8B9B8D',
        860,
        '#718D9A',
      ];
    case 'landslide':
      return [
        'interpolate',
        ['linear'],
        ['get', 'landslideRisk'],
        6,
        '#B7C2B8',
        20,
        '#B69B61',
        42,
        '#B66E64',
      ];
    default:
      return '#356B50';
  }
}

function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function findNearestLocality(
  lng: number,
  lat: number,
  localities: PuneLocality[]
): { locality: PuneLocality; distKm: number } | null {
  if (!localities.length) return null;
  let best = localities[0];
  let bestDist = haversineKm([lng, lat], best.coordinates);
  for (let i = 1; i < localities.length; i++) {
    const d = haversineKm([lng, lat], localities[i].coordinates);
    if (d < bestDist) {
      best = localities[i];
      bestDist = d;
    }
  }
  return { locality: best, distKm: bestDist };
}

export const MapExplorer: React.FC<MapExplorerProps> = ({
  localities,
  selectedLocalityId,
  onSelectLocality,
  onOpenReport,
  heightClass = 'h-[560px] lg:h-[640px]',
  initialOverlay = 'water_stress',
  showSearchInMap = true,
  wardsGeoJson = null,
  liveProperties = [],
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const skipNextEaseRef = useRef(false);
  const autoPickTimerRef = useRef<number | null>(null);

  const [mapStyleMode, setMapStyleMode] = useState<MapStyleMode>('2d');
  const [show3DBuildings, setShow3DBuildings] = useState(false);
  const [showPmcWards, setShowPmcWards] = useState(false);
  const [showLiveProperties, setShowLiveProperties] = useState(true);
  const [autoPickOnPoint, setAutoPickOnPoint] = useState(true);
  const [showMetro, setShowMetro] = useState(true);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showSchools, setShowSchools] = useState(true);
  const [showItHubs, setShowItHubs] = useState(false);
  const [pointerTelemetry, setPointerTelemetry] = useState<{
    lat: number;
    lng: number;
    nearestName: string;
    distKm: number;
  } | null>(null);
  const [activeOverlay, setActiveOverlay] = useState<RiskOverlayLayer>(initialOverlay);
  const [overlayExpanded, setOverlayExpanded] = useState(false);
  const [poiBarOpen, setPoiBarOpen] = useState(false);
  const [localityCardMinimized, setLocalityCardMinimized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [styleVersion, setStyleVersion] = useState(0);
  const [osmBuildings, setOsmBuildings] = useState<GeoJSON.FeatureCollection>({
    type: 'FeatureCollection',
    features: [],
  });
  const [osmRivers, setOsmRivers] = useState<GeoJSON.FeatureCollection>(PUNE_RIVERS_GEOJSON);
  const [loadingOsmBuildings, setLoadingOsmBuildings] = useState(false);

  const localitiesRef = useRef(localities);
  localitiesRef.current = localities;
  const selectedIdRef = useRef(selectedLocalityId);
  selectedIdRef.current = selectedLocalityId;
  const onSelectRef = useRef(onSelectLocality);
  onSelectRef.current = onSelectLocality;
  const autoPickRef = useRef(autoPickOnPoint);
  autoPickRef.current = autoPickOnPoint;

  const amenitiesGeoJson = useMemo(() => {
    const enabled: Record<AmenityCategory, boolean> = {
      metro: showMetro,
      upcoming_metro: showMetro,
      hospital: showHospitals,
      school: showSchools,
      it_park: showItHubs,
      hub_mall: showItHubs,
    };
    return buildAmenitiesGeoJson(enabled);
  }, [showMetro, showHospitals, showSchools, showItHubs]);

  const propertiesGeoJson = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: liveProperties
        .filter((p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
        .map((p) => ({
          type: 'Feature' as const,
          properties: {
            name_property: p.name_property,
            ward: p.name,
            price_lakhs: p.price_lakhs,
            predicted_fair_price: Number(p.predicted_fair_price.toFixed(1)),
            percent_diff: Number(p.percent_diff.toFixed(1)),
            water_scarcity_index: Number(p.water_scarcity_index.toFixed(1)),
            is_water_crisis_zone: p.is_water_crisis_zone,
          },
          geometry: {
            type: 'Point' as const,
            coordinates: [p.longitude, p.latitude],
          },
        })),
    }),
    [liveProperties]
  );

  const selectedLocality = useMemo(
    () => localities.find((l) => l.id === selectedLocalityId) ?? localities[0],
    [localities, selectedLocalityId]
  );

  // Sync custom GeoJSON layers whenever style finishes loading (100% synchronous so layers always attach)
  const syncCustomLayers = useCallback(
    (map: maplibregl.Map) => {
      registerTerrascoreMapIcons(map);

      const addOrUpdateSource = (id: string, data: GeoJSON.GeoJSON) => {
        const existing = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
        if (existing) {
          existing.setData(data);
        } else {
          map.addSource(id, { type: 'geojson', data });
        }
      };

      addOrUpdateSource('ts-pune-boundary', PUNE_BOUNDARY_GEOJSON);
      addOrUpdateSource('ts-pune-rivers', osmRivers);
      addOrUpdateSource('ts-network', buildLocalityNetworkGeoJson(localities));
      addOrUpdateSource('ts-polygons', buildLocalitiesPolygonGeoJson(localities));
      addOrUpdateSource('ts-buildings', osmBuildings);
      addOrUpdateSource('ts-points', buildLocalitiesPointGeoJson(localities));
      addOrUpdateSource(
        'ts-pmc-wards',
        wardsGeoJson ?? { type: 'FeatureCollection', features: [] }
      );
      addOrUpdateSource('ts-live-properties', propertiesGeoJson);
      addOrUpdateSource('ts-amenities', amenitiesGeoJson);

      if (!map.getLayer('ts-pmc-wards-fill')) {
        map.addLayer({
          id: 'ts-pmc-wards-fill',
          type: 'fill',
          source: 'ts-pmc-wards',
          layout: {
            visibility: showPmcWards && Boolean(wardsGeoJson) ? 'visible' : 'none',
          },
          paint: {
            'fill-color': [
              'case',
              ['==', ['get', 'hasLiveCsv'], true],
              getOverlayColorExpression(activeOverlay),
              'rgba(0,0,0,0)',
            ],
            'fill-opacity': activeOverlay === 'none' ? 0.04 : 0.34,
          },
        });
      }

      if (!map.getLayer('ts-pmc-wards-line')) {
        map.addLayer({
          id: 'ts-pmc-wards-line',
          type: 'line',
          source: 'ts-pmc-wards',
          layout: {
            visibility: showPmcWards && Boolean(wardsGeoJson) ? 'visible' : 'none',
          },
          paint: {
            'line-color': '#202923',
            'line-width': 0.9,
            'line-opacity': 0.45,
          },
        });
      }

      if (!map.getLayer('ts-boundary-line')) {
        map.addLayer({
          id: 'ts-boundary-line',
          type: 'line',
          source: 'ts-pune-boundary',
          paint: {
            'line-color': mapStyleMode === 'satellite' ? '#F0F1EC' : '#356B50',
            'line-width': 1.8,
            'line-dasharray': [4, 2],
            'line-opacity': 0.75,
          },
        });
      }

      if (!map.getLayer('ts-rivers-line')) {
        map.addLayer({
          id: 'ts-rivers-line',
          type: 'line',
          source: 'ts-pune-rivers',
          paint: {
            'line-color': '#718D9A',
            'line-width': 2.6,
            'line-opacity': 0.85,
          },
        });
      }

      if (!map.getLayer('ts-polygons-fill')) {
        map.addLayer({
          id: 'ts-polygons-fill',
          type: 'fill',
          source: 'ts-polygons',
          paint: {
            'fill-color': getOverlayColorExpression(activeOverlay),
            'fill-opacity': activeOverlay === 'none' ? 0.1 : 0.42,
          },
        });
      }

      if (!map.getLayer('ts-polygons-outline')) {
        map.addLayer({
          id: 'ts-polygons-outline',
          type: 'line',
          source: 'ts-polygons',
          paint: {
            'line-color': [
              'case',
              ['==', ['get', 'id'], selectedLocalityId],
              '#202923',
              mapStyleMode === 'satellite' ? '#F0F1EC' : '#356B50',
            ],
            'line-width': ['case', ['==', ['get', 'id'], selectedLocalityId], 2.8, 1.2],
            'line-opacity': 0.9,
          },
        });
      }

      if (!map.getLayer('ts-network-line')) {
        map.addLayer({
          id: 'ts-network-line',
          type: 'line',
          source: 'ts-network',
          paint: {
            'line-color': mapStyleMode === 'satellite' ? '#D9DED6' : '#8B9B8D',
            'line-width': 1,
            'line-dasharray': [2, 2],
            'line-opacity': 0.55,
          },
        });
      }

      if (!map.getLayer('ts-3d-buildings')) {
        map.addLayer({
          id: 'ts-3d-buildings',
          type: 'fill-extrusion',
          source: 'ts-buildings',
          layout: {
            visibility: show3DBuildings ? 'visible' : 'none',
          },
          paint: {
            'fill-extrusion-color': '#8B9B8D',
            'fill-extrusion-height': ['get', 'height'],
            'fill-extrusion-base': ['get', 'base'],
            'fill-extrusion-opacity': 0.78,
          },
        });
      }

      if (!map.getLayer('ts-points-circle')) {
        map.addLayer({
          id: 'ts-points-circle',
          type: 'circle',
          source: 'ts-points',
          paint: {
            'circle-radius': ['case', ['==', ['get', 'id'], selectedLocalityId], 10, 6.5],
            'circle-color': [
              'case',
              ['==', ['get', 'id'], selectedLocalityId],
              '#202923',
              '#356B50',
            ],
            'circle-stroke-color': '#F0F1EC',
            'circle-stroke-width': 2.2,
          },
        });
      }

      if (!map.getLayer('ts-points-label')) {
        map.addLayer({
          id: 'ts-points-label',
          type: 'symbol',
          source: 'ts-points',
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
            'text-size': 11,
            'text-offset': [0, 1.35],
            'text-anchor': 'top',
          },
          paint: {
            'text-color': mapStyleMode === 'satellite' ? '#FFFFFF' : '#202923',
            'text-halo-color': mapStyleMode === 'satellite' ? '#202923' : '#F0F1EC',
            'text-halo-width': 1.8,
          },
        });
      }

      if (!map.getLayer('ts-live-properties-circle')) {
        map.addLayer({
          id: 'ts-live-properties-circle',
          type: 'symbol',
          source: 'ts-live-properties',
          layout: {
            visibility: showLiveProperties && liveProperties.length > 0 ? 'visible' : 'none',
            'icon-image': [
              'case',
              ['==', ['get', 'is_water_crisis_zone'], 1],
              'icon-property-crisis',
              ['>', ['get', 'percent_diff'], 5],
              'icon-property-over',
              'icon-property-safe',
            ],
            'icon-size': 0.92,
            'icon-allow-overlap': true,
          },
        });
      }

      if (!map.getLayer('ts-amenities-circle')) {
        map.addLayer({
          id: 'ts-amenities-circle',
          type: 'symbol',
          source: 'ts-amenities',
          layout: {
            'icon-image': [
              'match',
              ['get', 'category'],
              'metro',
              'icon-metro',
              'upcoming_metro',
              'icon-upcoming-metro',
              'hospital',
              'icon-hospital',
              'school',
              'icon-school',
              'icon-it-hub',
            ],
            'icon-size': 0.98,
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          },
        });
      }

      if (!map.getLayer('ts-amenities-label')) {
        map.addLayer({
          id: 'ts-amenities-label',
          type: 'symbol',
          source: 'ts-amenities',
          minzoom: 12.1,
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
            'text-size': 10,
            'text-offset': [0, 1.45],
            'text-anchor': 'top',
          },
          paint: {
            'text-color': mapStyleMode === 'satellite' ? '#FFFFFF' : '#202923',
            'text-halo-color': mapStyleMode === 'satellite' ? '#202923' : '#FAFAF7',
            'text-halo-width': 1.6,
          },
        });
      }
    },
    [
      localities,
      mapStyleMode,
      activeOverlay,
      show3DBuildings,
      selectedLocalityId,
      wardsGeoJson,
      propertiesGeoJson,
      amenitiesGeoJson,
      showPmcWards,
      showLiveProperties,
      liveProperties.length,
    ]
  );

  // Initialize MapLibre instance
  useEffect(() => {
    if (!mapContainerRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: buildMapStyle('2d'),
        center: selectedLocality ? selectedLocality.coordinates : PUNE_CENTER,
        zoom: 11.45,
        pitch: 12,
        bearing: 0,
        attributionControl: { compact: true },
      });
    } catch {
      setWebglError(true);
      return;
    }

    mapRef.current = map;

    map.on('style.load', () => {
      syncCustomLayers(map);
      setStyleVersion((v) => v + 1);
    });

    map.on('click', 'ts-points-circle', (e) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (id) {
        onSelectLocality(id);
      }
    });

    map.on('click', 'ts-polygons-fill', (e) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (id) {
        onSelectLocality(id);
      }
    });

    map.on('mouseenter', 'ts-points-circle', (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const props = e.features?.[0]?.properties;
      const coords = (e.features?.[0]?.geometry as GeoJSON.Point | undefined)?.coordinates as
        | [number, number]
        | undefined;
      if (props && coords) {
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 12,
        })
          .setLngLat(coords)
          .setHTML(
            `<div style="min-width:160px">
              <div style="font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#356B50;font-weight:700">${props.subregion}</div>
              <div style="font-size:14px;font-weight:800;margin-top:2px">${props.name}</div>
              <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:11px;border-top:1px solid rgba(32,41,35,0.1);padding-top:5px">
                <span>AHP Safety: <b>${props.safetyIndex}</b></span>
                <span>Water Stress: <b>${props.waterStress}</b></span>
              </div>
            </div>`
          )
          .addTo(map);
      }
    });

    map.on('mouseleave', 'ts-points-circle', () => {
      map.getCanvas().style.cursor = '';
      popupRef.current?.remove();
    });

    map.on('mouseenter', 'ts-live-properties-circle', (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const props = e.features?.[0]?.properties;
      const coords = (e.features?.[0]?.geometry as GeoJSON.Point | undefined)?.coordinates as
        | [number, number]
        | undefined;
      if (props && coords) {
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 10,
        })
          .setLngLat(coords)
          .setHTML(
            `<div style="min-width:190px">
              <div style="font-size:9px;letter-spacing:0.12em;text-transform:uppercase;color:#356B50;font-weight:700">${props.ward}</div>
              <div style="font-size:13px;font-weight:800;margin-top:2px">${props.name_property}</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px;font-size:11px;border-top:1px solid rgba(32,41,35,0.1);padding-top:5px">
                <span>Ask: <b>₹${props.price_lakhs}L</b></span>
                <span>Fair: <b>₹${props.predicted_fair_price}L</b></span>
                <span>Gap: <b>${props.percent_diff > 0 ? '+' : ''}${props.percent_diff}%</b></span>
                <span>Water: <b>${props.water_scarcity_index}/100</b></span>
              </div>
            </div>`
          )
          .addTo(map);
      }
    });

    map.on('mouseleave', 'ts-live-properties-circle', () => {
      map.getCanvas().style.cursor = '';
      popupRef.current?.remove();
    });

    map.on('mouseenter', 'ts-amenities-circle', (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const props = e.features?.[0]?.properties;
      const coords = (e.features?.[0]?.geometry as GeoJSON.Point | undefined)?.coordinates as
        | [number, number]
        | undefined;
      if (props && coords) {
        const badgeLabel =
          props.category === 'metro'
            ? 'METRO STATION'
            : props.category === 'upcoming_metro'
              ? 'UPCOMING METRO LINE 3'
              : props.category === 'hospital'
                ? 'HOSPITAL'
                : props.category === 'school'
                  ? 'SCHOOL / UNIVERSITY'
                  : 'IT PARK / HUB';
        const badgeColor =
          props.category === 'hospital'
            ? '#B66E64'
            : props.category === 'school'
              ? '#5B6AD0'
              : props.category === 'upcoming_metro'
                ? '#B69B61'
                : '#356B50';
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 10,
        })
          .setLngLat(coords)
          .setHTML(
            `<div style="min-width:165px">
              <div style="font-size:9px;letter-spacing:0.12em;text-transform:uppercase;color:${badgeColor};font-weight:700">${badgeLabel}</div>
              <div style="font-size:13px;font-weight:800;margin-top:2px">${props.name}</div>
              <div style="font-size:11px;color:rgba(32,41,35,0.7);margin-top:3px">${props.note}</div>
            </div>`
          )
          .addTo(map);
      }
    });

    map.on('mouseleave', 'ts-amenities-circle', () => {
      map.getCanvas().style.cursor = '';
      popupRef.current?.remove();
    });

    // Point-to-area: compute nearest locality live on mousemove, and auto-pick without jerking camera
    map.on('mousemove', (e) => {
      const nearest = findNearestLocality(e.lngLat.lng, e.lngLat.lat, localitiesRef.current);
      if (!nearest) return;
      setPointerTelemetry({
        lat: e.lngLat.lat,
        lng: e.lngLat.lng,
        nearestName: nearest.locality.name,
        distKm: nearest.distKm,
      });

      if (autoPickRef.current && nearest.locality.id !== selectedIdRef.current) {
        if (autoPickTimerRef.current) {
          window.clearTimeout(autoPickTimerRef.current);
        }
        const targetId = nearest.locality.id;
        autoPickTimerRef.current = window.setTimeout(() => {
          if (targetId !== selectedIdRef.current) {
            skipNextEaseRef.current = true;
            onSelectRef.current(targetId);
          }
        }, 120);
      }
    });

    map.on('mouseout', () => {
      if (autoPickTimerRef.current) {
        window.clearTimeout(autoPickTimerRef.current);
      }
      setPointerTelemetry(null);
    });

    // Click anywhere on empty map area -> pick nearest locality immediately
    map.on('click', (e) => {
      const hitLayers = ['ts-points-circle', 'ts-polygons-fill', 'ts-live-properties-circle', 'ts-amenities-circle'].filter(
        (l) => Boolean(map.getLayer(l))
      );
      const hits = map.queryRenderedFeatures(e.point, { layers: hitLayers });
      if (hits.length === 0) {
        const nearest = findNearestLocality(e.lngLat.lng, e.lngLat.lat, localitiesRef.current);
        if (nearest) {
          onSelectRef.current(nearest.locality.id);
        }
      }
    });

    return () => {
      if (autoPickTimerRef.current) {
        window.clearTimeout(autoPickTimerRef.current);
      }
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Handle real Map Style switches (2D / Satellite / 3D Terrain)
  const handleStyleSwitch = (mode: MapStyleMode) => {
    setMapStyleMode(mode);
    const map = mapRef.current;
    if (!map) return;

    map.setStyle(buildMapStyle(mode));
    map.once('style.load', () => {
      syncCustomLayers(map);
      if (mode === 'terrain') {
        map.easeTo({ pitch: 56, bearing: -18, duration: 900 });
      } else {
        map.easeTo({ pitch: show3DBuildings ? 42 : 12, bearing: 0, duration: 750 });
      }
    });
  };

  // Update overlay paint expressions without resetting the map style
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer('ts-polygons-fill')) return;
    map.setPaintProperty('ts-polygons-fill', 'fill-color', getOverlayColorExpression(activeOverlay));
    map.setPaintProperty('ts-polygons-fill', 'fill-opacity', activeOverlay === 'none' ? 0.1 : 0.42);
    if (map.getLayer('ts-pmc-wards-fill')) {
      map.setPaintProperty('ts-pmc-wards-fill', 'fill-color', [
        'case',
        ['==', ['get', 'hasLiveCsv'], true],
        getOverlayColorExpression(activeOverlay),
        'rgba(0,0,0,0)',
      ]);
      map.setPaintProperty('ts-pmc-wards-fill', 'fill-opacity', activeOverlay === 'none' ? 0.04 : 0.34);
    }
  }, [activeOverlay, styleVersion]);

  // Fetch real Mula, Mutha, Pavana river geometries from OpenStreetMap Overpass once
  useEffect(() => {
    let active = true;
    fetchOsmPuneRivers().then((fc) => {
      if (!active || !fc) return;
      setOsmRivers(fc);
      const src = mapRef.current?.getSource('ts-pune-rivers') as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(fc);
    });
    return () => {
      active = false;
    };
  }, []);

  // Toggle 3D Buildings independently of 3D Terrain — loads real OpenStreetMap building footprints
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer('ts-3d-buildings')) return;
    map.setLayoutProperty('ts-3d-buildings', 'visibility', show3DBuildings ? 'visible' : 'none');
    if (!show3DBuildings) return;

    const loadBuildingsForView = async () => {
      const b = map.getBounds();
      setLoadingOsmBuildings(true);
      const fc = await fetchOsmBuildingsInBounds({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
      });
      setLoadingOsmBuildings(false);
      if (fc) {
        setOsmBuildings(fc);
        const src = mapRef.current?.getSource('ts-buildings') as maplibregl.GeoJSONSource | undefined;
        if (src) src.setData(fc);
      }
    };

    if (map.getZoom() < 13.6) {
      map.easeTo({ zoom: 14.0, pitch: 48, duration: 750 });
      map.once('moveend', loadBuildingsForView);
    } else {
      if (map.getPitch() < 30) {
        map.easeTo({ pitch: 44, duration: 700 });
      }
      loadBuildingsForView();
    }
  }, [show3DBuildings, selectedLocalityId, styleVersion]);

  // Sync live PMC ward GeoJSON & property scatter layers from Pune_Project FastAPI
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource('ts-live-properties')) return;
    const wardsSource = map.getSource('ts-pmc-wards') as maplibregl.GeoJSONSource | undefined;
    if (wardsSource && wardsGeoJson) {
      wardsSource.setData(wardsGeoJson);
    }
    if (map.getLayer('ts-pmc-wards-fill')) {
      map.setLayoutProperty(
        'ts-pmc-wards-fill',
        'visibility',
        showPmcWards && Boolean(wardsGeoJson) ? 'visible' : 'none'
      );
    }
    if (map.getLayer('ts-pmc-wards-line')) {
      map.setLayoutProperty(
        'ts-pmc-wards-line',
        'visibility',
        showPmcWards && Boolean(wardsGeoJson) ? 'visible' : 'none'
      );
    }

    const propsSource = map.getSource('ts-live-properties') as maplibregl.GeoJSONSource | undefined;
    if (propsSource) {
      propsSource.setData(propertiesGeoJson);
    }
    if (map.getLayer('ts-live-properties-circle')) {
      map.setLayoutProperty(
        'ts-live-properties-circle',
        'visibility',
        showLiveProperties && liveProperties.length > 0 ? 'visible' : 'none'
      );
    }

    const amenitiesSource = map.getSource('ts-amenities') as maplibregl.GeoJSONSource | undefined;
    if (amenitiesSource) {
      amenitiesSource.setData(amenitiesGeoJson);
    }
  }, [
    wardsGeoJson,
    propertiesGeoJson,
    amenitiesGeoJson,
    showPmcWards,
    showLiveProperties,
    liveProperties.length,
    styleVersion,
  ]);

  // Fly smoothly to newly selected locality (suppressed during hover auto-pick so camera stays steady)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedLocality) return;
    if (map.getLayer('ts-points-circle')) {
      map.setPaintProperty('ts-points-circle', 'circle-radius', [
        'case',
        ['==', ['get', 'id'], selectedLocalityId],
        10,
        6.5,
      ]);
      map.setPaintProperty('ts-points-circle', 'circle-color', [
        'case',
        ['==', ['get', 'id'], selectedLocalityId],
        '#202923',
        '#356B50',
      ]);
      map.setPaintProperty('ts-polygons-outline', 'line-width', [
        'case',
        ['==', ['get', 'id'], selectedLocalityId],
        2.8,
        1.2,
      ]);
    }
    if (skipNextEaseRef.current) {
      skipNextEaseRef.current = false;
      return;
    }
    map.easeTo({
      center: selectedLocality.coordinates,
      zoom: Math.max(map.getZoom(), 11.75),
      duration: 750,
    });
  }, [selectedLocalityId, selectedLocality, styleVersion]);

  const toggleFullscreen = async () => {
    if (!wrapperRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await wrapperRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const overlayMeta = OVERLAY_META[activeOverlay];

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full overflow-hidden border border-hairline bg-[#E6EAE3] ${
        isFullscreen ? 'h-screen' : heightClass
      }`}
    >
      {/* MapLibre Canvas */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* WebGL Unavailable Fallback */}
      {webglError && (
        <div className="absolute inset-0 bg-[#E6EAE3] bg-cartographic-grid p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <DataBadge status="ILLUSTRATIVE" label="2D SVG CARTOGRAPHIC FALLBACK" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 max-w-3xl mx-auto">
            {localities.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => onSelectLocality(loc.id)}
                className={`p-3 border text-left transition-all ${
                  loc.id === selectedLocalityId
                    ? 'bg-forest-green text-white border-forest-green'
                    : 'bg-[#FAFAF7] text-deep-ink border-hairline'
                }`}
              >
                <div className="text-xs font-bold">{loc.name}</div>
                <div className="text-[10px] font-mono opacity-75">AHP {loc.investmentSafetyIndex}</div>
              </button>
            ))}
          </div>
          <div className="text-[11px] font-mono text-deep-ink/60 text-center">
            Interactive map canvas requires WebGL support; click any locality node above.
          </div>
        </div>
      )}

      {/* Top Left Controls: Style Switcher + 3D Buildings + Search */}
      <div className="absolute top-3 left-3 right-14 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center bg-[#FAFAF7]/95 backdrop-blur-sm border border-hairline p-0.5 shadow-sm rounded-[2px]">
          {(
            [
              { id: '2d', label: '2D Map', icon: MapIcon },
              { id: 'satellite', label: 'Satellite', icon: Satellite },
              { id: 'terrain', label: '3D Terrain', icon: Mountain },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = mapStyleMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleStyleSwitch(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors rounded-[1px] ${
                  active
                    ? 'bg-forest-green text-white'
                    : 'text-deep-ink/75 hover:text-deep-ink hover:bg-mist-grey/45'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Independent 3D Buildings Toggle (Live OpenStreetMap Footprints) */}
        <button
          type="button"
          onClick={() => setShow3DBuildings((b) => !b)}
          title="Load live 3D OpenStreetMap building footprints & heights"
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] border shadow-sm transition-colors rounded-[2px] ${
            show3DBuildings
              ? 'bg-deep-ink text-white border-deep-ink'
              : 'bg-[#FAFAF7]/95 text-deep-ink/80 border-hairline hover:border-deep-ink/30'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>{loadingOsmBuildings ? 'OSM 3D...' : '3D OSM'}</span>
        </button>

        {wardsGeoJson && (
          <button
            type="button"
            onClick={() => setShowPmcWards((w) => !w)}
            title="Toggle real PMC 2022 + PCMC ward boundaries from Pune_Project"
            className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.07em] border shadow-sm transition-colors rounded-[2px] ${
              showPmcWards
                ? 'bg-forest-green text-white border-forest-green'
                : 'bg-[#FAFAF7]/95 text-deep-ink/80 border-hairline hover:border-deep-ink/30'
            }`}
          >
            <span>Wards</span>
          </button>
        )}

        {liveProperties.length > 0 && (
          <button
            type="button"
            onClick={() => setShowLiveProperties((p) => !p)}
            title="Toggle real geocoded properties from PUNE_FINAL_PREDICTIONS.csv"
            className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.07em] border shadow-sm transition-colors rounded-[2px] ${
              showLiveProperties
                ? 'bg-periwinkle text-white border-periwinkle'
                : 'bg-[#FAFAF7]/95 text-deep-ink/80 border-hairline hover:border-deep-ink/30'
            }`}
          >
            <span>Props ({liveProperties.length})</span>
          </button>
        )}

        {/* Auto-Pick Nearest Locality on Point */}
        <button
          type="button"
          onClick={() => setAutoPickOnPoint((a) => !a)}
          title="Automatically select the nearest locality as you point across the map"
          className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.07em] border shadow-sm transition-colors rounded-[2px] ${
            autoPickOnPoint
              ? 'bg-forest-green text-white border-forest-green'
              : 'bg-[#FAFAF7]/95 text-deep-ink/80 border-hairline hover:border-deep-ink/30'
          }`}
        >
          <Crosshair className="w-3 h-3" />
          <span className="hidden sm:inline">Auto-Pick</span>
        </button>

        {/* Collapsible Map Pins Toggle */}
        <button
          type="button"
          onClick={() => setPoiBarOpen((o) => !o)}
          title="Toggle Metro, Hospital, School & IT Hub map pins"
          className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.07em] border shadow-sm transition-colors rounded-[2px] ${
            poiBarOpen
              ? 'bg-deep-ink text-white border-deep-ink'
              : 'bg-[#FAFAF7]/95 text-deep-ink/80 border-hairline hover:border-deep-ink/30'
          }`}
        >
          <SlidersHorizontal className="w-3 h-3" />
          <span>Pins</span>
          {poiBarOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {showSearchInMap && (
          <div className="pointer-events-auto w-40 hidden xl:block">
            <LocalitySearch
              localities={localities}
              selectedId={selectedLocalityId}
              onSelect={onSelectLocality}
              compact
              placeholder="Jump to locality..."
            />
          </div>
        )}

        {/* Collapsible Row 2: Metro, Hospitals, Schools, IT & Hubs */}
        {poiBarOpen && (
          <div className="w-full flex flex-wrap items-center gap-1 pointer-events-none pt-0.5">
            <button
              type="button"
              onClick={() => setShowMetro((m) => !m)}
              title="Toggle operational Metro & Line 3 stations"
              className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] border shadow-sm transition-colors rounded-[2px] ${
                showMetro
                  ? 'bg-[#FAFAF7] text-forest-green border-forest-green'
                  : 'bg-[#FAFAF7]/85 text-deep-ink/55 border-hairline'
              }`}
            >
              <TrainFront className="w-3 h-3" />
              <span>Metro (33)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHospitals((h) => !h)}
              title="Toggle major Pune hospitals"
              className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] border shadow-sm transition-colors rounded-[2px] ${
                showHospitals
                  ? 'bg-[#FAFAF7] text-muted-coral border-muted-coral'
                  : 'bg-[#FAFAF7]/85 text-deep-ink/55 border-hairline'
              }`}
            >
              <HeartPulse className="w-3 h-3" />
              <span>Hospitals (6)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSchools((s) => !s)}
              title="Toggle top Pune schools & universities"
              className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] border shadow-sm transition-colors rounded-[2px] ${
                showSchools
                  ? 'bg-[#FAFAF7] text-periwinkle-deep border-periwinkle'
                  : 'bg-[#FAFAF7]/85 text-deep-ink/55 border-hairline'
              }`}
            >
              <GraduationCap className="w-3 h-3" />
              <span>Schools (6)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowItHubs((i) => !i)}
              title="Toggle IT Parks, Airport, Railway & Malls"
              className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] border shadow-sm transition-colors rounded-[2px] ${
                showItHubs
                  ? 'bg-[#FAFAF7] text-deep-ink border-deep-ink'
                  : 'bg-[#FAFAF7]/85 text-deep-ink/55 border-hairline'
              }`}
            >
              <span>IT &amp; Hubs (10)</span>
            </button>
          </div>
        )}
      </div>

      {/* Top Right Navigation Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1">
        {[
          {
            label: 'Zoom in',
            icon: Plus,
            onClick: () => mapRef.current?.zoomIn({ duration: 300 }),
          },
          {
            label: 'Zoom out',
            icon: Minus,
            onClick: () => mapRef.current?.zoomOut({ duration: 300 }),
          },
          {
            label: 'Reset north',
            icon: Compass,
            onClick: () => mapRef.current?.easeTo({ bearing: 0, duration: 450 }),
          },
          {
            label: 'Reset camera to Pune Basin',
            icon: RotateCcw,
            onClick: () =>
              mapRef.current?.easeTo({
                center: PUNE_CENTER,
                zoom: 11.2,
                pitch: mapStyleMode === 'terrain' ? 54 : 12,
                bearing: 0,
                duration: 700,
              }),
          },
          {
            label: isFullscreen ? 'Exit fullscreen' : 'Fullscreen map',
            icon: isFullscreen ? Minimize2 : Maximize2,
            onClick: toggleFullscreen,
          },
        ].map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            onClick={onClick}
            className="w-8 h-8 flex items-center justify-center bg-[#FAFAF7]/95 border border-hairline hover:border-deep-ink/35 text-deep-ink shadow-sm transition-colors rounded-[2px]"
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}
      </div>

      {/* Bottom Left: Minimizable Risk Overlay Layer Switcher + Compact Legend */}
      <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm z-10 bg-[#FAFAF7]/95 backdrop-blur-sm border border-hairline shadow-panel rounded-[2px]">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            onClick={() => setOverlayExpanded((e) => !e)}
            className="flex items-center gap-2 text-left min-w-0 flex-1"
            title={overlayExpanded ? 'Minimize layer controls' : 'Expand risk layer switcher'}
          >
            <Layers className="w-3.5 h-3.5 text-forest-green shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-deep-ink font-semibold truncate">
                  {overlayMeta.label}
                </span>
                <span className="inline-flex items-center gap-1">
                  {overlayMeta.stops.map((stop) => (
                    <span
                      key={stop.label}
                      title={stop.label}
                      className="w-2 h-2 inline-block border border-deep-ink/20 rounded-[1px]"
                      style={{ backgroundColor: stop.color }}
                    />
                  ))}
                </span>
              </div>
              {!overlayExpanded && pointerTelemetry && (
                <div className="text-[9px] font-mono text-deep-ink/60 truncate">
                  {pointerTelemetry.lat.toFixed(3)}°N, {pointerTelemetry.lng.toFixed(3)}°E → {pointerTelemetry.nearestName} ({pointerTelemetry.distKm.toFixed(1)} km)
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setOverlayExpanded((e) => !e)}
            aria-label={overlayExpanded ? 'Minimize risk layer drawer' : 'Expand risk layer drawer'}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono uppercase border border-hairline bg-white hover:border-deep-ink/30 text-deep-ink/75 rounded-[2px] shrink-0"
          >
            <span>{overlayExpanded ? 'Hide' : 'Layers'}</span>
            {overlayExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>
        </div>

        {overlayExpanded && (
          <div className="px-3 pb-3 pt-2 border-t border-hairline space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-deep-ink/55">
                Select Spatial Overlay
              </span>
              <DataBadge
                status={
                  selectedLocality?.dataStatus === 'LIVE_API' &&
                  (activeOverlay === 'water_stress' ||
                    activeOverlay === 'flood_risk' ||
                    activeOverlay === 'air_quality' ||
                    activeOverlay === 'rainfall')
                    ? 'LIVE_API'
                    : 'ILLUSTRATIVE'
                }
                label={
                  selectedLocality?.dataStatus === 'LIVE_API' &&
                  (activeOverlay === 'water_stress' ||
                    activeOverlay === 'flood_risk' ||
                    activeOverlay === 'air_quality' ||
                    activeOverlay === 'rainfall')
                    ? 'LIVE CSV · GEOJSON'
                    : 'BASELINE PROXY'
                }
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'water_stress', label: 'Water Stress' },
                  { id: 'flood_risk', label: 'Flood' },
                  { id: 'air_quality', label: 'AQI' },
                  { id: 'seismic_risk', label: 'Seismic' },
                  { id: 'rainfall', label: 'Rainfall' },
                  { id: 'landslide', label: 'Landslide' },
                  { id: 'none', label: 'Clean' },
                ] as const
              ).map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setActiveOverlay(layer.id)}
                  className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] border transition-colors rounded-[1px] ${
                    activeOverlay === layer.id
                      ? 'bg-forest-green text-white border-forest-green'
                      : 'bg-soft-white text-deep-ink/75 border-hairline hover:border-deep-ink/30'
                  }`}
                >
                  {layer.label}
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-hairline">
              <div className="flex items-center justify-between text-[10px] font-mono text-deep-ink/65">
                <span>{overlayMeta.unit}</span>
              </div>
              <p className="text-[11px] text-deep-ink/65 mt-0.5 leading-snug">
                {overlayMeta.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-1.5">
                {overlayMeta.stops.map((stop) => (
                  <div key={stop.label} className="inline-flex items-center gap-1.5 text-[10px] font-mono text-deep-ink/80">
                    <span
                      className="w-2.5 h-2.5 inline-block border border-deep-ink/20"
                      style={{ backgroundColor: stop.color }}
                    />
                    <span>{stop.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Right Quick Selected Locality Pill/Card (Minimizable, lifted above attribution & chatbot) */}
      {selectedLocality && onOpenReport && (
        <div className="hidden lg:block absolute bottom-14 right-3 z-10 w-56 bg-[#FAFAF7]/95 backdrop-blur-sm border border-hairline shadow-panel rounded-[2px]">
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setLocalityCardMinimized((m) => !m)}
              className="flex items-baseline justify-between gap-2 flex-1 min-w-0 text-left"
              title={localityCardMinimized ? 'Expand locality details' : 'Minimize locality card'}
            >
              <span className="font-condensed-heading text-base text-deep-ink truncate">
                {selectedLocality.name}
              </span>
              <span className="font-mono text-xs font-bold text-forest-green shrink-0">
                {selectedLocality.investmentSafetyIndex}/100
              </span>
            </button>
            <button
              type="button"
              onClick={() => setLocalityCardMinimized((m) => !m)}
              aria-label={localityCardMinimized ? 'Expand selected locality' : 'Minimize selected locality'}
              className="p-0.5 text-deep-ink/55 hover:text-deep-ink shrink-0"
            >
              {localityCardMinimized ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {!localityCardMinimized && (
            <div className="px-3 pb-3 pt-1.5 border-t border-hairline">
              <p className="text-[11px] text-deep-ink/65 line-clamp-2">
                {selectedLocality.tagline}
              </p>
              <button
                type="button"
                onClick={() => onOpenReport(selectedLocality.id)}
                className="mt-2.5 w-full py-1.5 bg-deep-ink text-white text-[10px] font-mono uppercase tracking-[0.12em] hover:bg-forest-green transition-colors"
              >
                Open Locality Brief →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
