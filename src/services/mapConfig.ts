import type { StyleSpecification } from 'maplibre-gl';
import type { MapStyleMode } from '../types/terrascore';

export const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_TOKEN as string | undefined)?.trim() || '';
export const HAS_MAPBOX_TOKEN = Boolean(MAPBOX_TOKEN);

/**
 * Generates clean, self-contained MapLibre StyleSpecifications for:
 * 1. 2D Cartographic (Esri World Light Gray Canvas + Reference Labels, zero API key)
 * 2. Satellite Imagery (Esri World Imagery + World Boundaries & Places labels)
 * 3. 3D Terrain (Esri Light Gray base + AWS Terrarium DEM hillshade & 3D terrain)
 *
 * When VITE_MAPBOX_TOKEN is provided, Mapbox tile endpoints are used automatically.
 */
export function buildMapStyle(mode: MapStyleMode): StyleSpecification {
  const esriLightGrayBase = [
    'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
  ];

  const esriLightGrayLabels = [
    'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  ];

  const esriSatelliteTiles = [
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  ];

  const esriSatelliteLabels = [
    'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
  ];

  const mapboxStreetsTiles = [
    `https://api.mapbox.com/styles/v1/mapbox/light-v11/tiles/256/{z}/{x}/{y}?access_token=${MAPBOX_TOKEN}`,
  ];

  const mapboxSatTiles = [
    `https://api.mapbox.com/v4/mapbox.satellite/{z}/{x}/{y}@2x.png?access_token=${MAPBOX_TOKEN}`,
  ];

  const demTiles = HAS_MAPBOX_TOKEN
    ? [`https://api.mapbox.com/v4/mapbox.terrain-rgb/{z}/{x}/{y}.pngraw?access_token=${MAPBOX_TOKEN}`]
    : ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'];

  const demEncoding = HAS_MAPBOX_TOKEN ? 'mapbox' : 'terrarium';

  if (mode === 'satellite') {
    return {
      version: 8,
      name: 'TERRASCORE Satellite',
      sources: {
        satellite: {
          type: 'raster',
          tiles: HAS_MAPBOX_TOKEN ? mapboxSatTiles : esriSatelliteTiles,
          tileSize: 256,
          maxzoom: 19,
          attribution: HAS_MAPBOX_TOKEN ? '© Mapbox © Maxar' : '© Esri, Maxar, Earthstar Geographics',
        },
        labels: {
          type: 'raster',
          tiles: esriSatelliteLabels,
          tileSize: 256,
          maxzoom: 19,
        },
      },
      layers: [
        {
          id: 'satellite-base',
          type: 'raster',
          source: 'satellite',
          paint: {
            'raster-saturation': -0.18,
            'raster-contrast': 0.06,
          },
        },
        {
          id: 'satellite-labels',
          type: 'raster',
          source: 'labels',
          paint: {
            'raster-opacity': 0.88,
          },
        },
      ],
    };
  }

  if (mode === 'terrain') {
    return {
      version: 8,
      name: 'TERRASCORE 3D Terrain',
      sources: {
        'base-light': {
          type: 'raster',
          tiles: HAS_MAPBOX_TOKEN ? mapboxStreetsTiles : esriLightGrayBase,
          tileSize: 256,
          maxzoom: HAS_MAPBOX_TOKEN ? 20 : 16,
          attribution: '© Esri, HERE, Garmin | Elevation: AWS Terrain Tiles',
        },
        'base-labels': {
          type: 'raster',
          tiles: esriLightGrayLabels,
          tileSize: 256,
          maxzoom: 16,
        },
        'terrain-dem': {
          type: 'raster-dem',
          tiles: demTiles,
          tileSize: 256,
          encoding: demEncoding,
          maxzoom: 15,
        },
      },
      terrain: {
        source: 'terrain-dem',
        exaggeration: 1.65,
      },
      layers: [
        {
          id: 'terrain-base-raster',
          type: 'raster',
          source: 'base-light',
          paint: {
            'raster-saturation': -0.2,
            'raster-brightness-min': 0.03,
            'raster-contrast': 0.05,
          },
        },
        {
          id: 'terrain-hillshade',
          type: 'hillshade',
          source: 'terrain-dem',
          paint: {
            'hillshade-exaggeration': 0.52,
            'hillshade-shadow-color': '#202923',
            'hillshade-highlight-color': '#F0F1EC',
            'hillshade-accent-color': '#8B9B8D',
          },
        },
        {
          id: 'terrain-labels-raster',
          type: 'raster',
          source: 'base-labels',
          paint: {
            'raster-opacity': 0.85,
          },
        },
      ],
    };
  }

  // Default: 2D Editorial Cartographic Map
  return {
    version: 8,
    name: 'TERRASCORE 2D Cartographic',
    sources: {
      'base-light': {
        type: 'raster',
        tiles: HAS_MAPBOX_TOKEN ? mapboxStreetsTiles : esriLightGrayBase,
        tileSize: 256,
        maxzoom: HAS_MAPBOX_TOKEN ? 20 : 16,
        attribution: HAS_MAPBOX_TOKEN ? '© Mapbox © OpenStreetMap' : '© Esri, HERE, Garmin, © OpenStreetMap contributors',
      },
      'base-labels': {
        type: 'raster',
        tiles: esriLightGrayLabels,
        tileSize: 256,
        maxzoom: 16,
      },
    },
    layers: [
      {
        id: 'carto-base',
        type: 'raster',
        source: 'base-light',
        paint: {
          'raster-saturation': -0.3,
          'raster-contrast': 0.04,
          'raster-brightness-max': 0.97,
        },
      },
      ...(HAS_MAPBOX_TOKEN
        ? []
        : [
            {
              id: 'carto-labels',
              type: 'raster' as const,
              source: 'base-labels',
              paint: {
                'raster-opacity': 0.88,
              },
            },
          ]),
    ],
  };
}
