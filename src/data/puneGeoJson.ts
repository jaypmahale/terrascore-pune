import type { PuneLocality } from '../types/terrascore';

export const INDIA_CENTER: [number, number] = [78.9629, 21.2];
export const MAHARASHTRA_CENTER: [number, number] = [75.3, 19.15];
export const PUNE_CENTER: [number, number] = [73.8567, 18.532];

export const INDIA_NETWORK_NODES = [
  { id: 'delhi', name: 'Delhi NCR', coords: [77.209, 28.6139] as [number, number], status: 'Roadmap' },
  { id: 'mumbai', name: 'Mumbai', coords: [72.8777, 19.076] as [number, number], status: 'Roadmap' },
  { id: 'pune', name: 'Pune (Pilot)', coords: [73.8567, 18.5204] as [number, number], status: 'Active Pilot' },
  { id: 'hyderabad', name: 'Hyderabad', coords: [78.4867, 17.385] as [number, number], status: 'Roadmap' },
  { id: 'bengaluru', name: 'Bengaluru', coords: [77.5946, 12.9716] as [number, number], status: 'Backtest Planned' },
  { id: 'chennai', name: 'Chennai', coords: [80.2707, 13.0827] as [number, number], status: 'Backtest Planned' },
];

export const INDIA_NETWORK_ARCS_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: { label: 'Delhi – Pune' },
      geometry: { type: 'LineString' as const, coordinates: [[77.209, 28.6139], [73.8567, 18.5204]] },
    },
    {
      type: 'Feature' as const,
      properties: { label: 'Mumbai – Pune' },
      geometry: { type: 'LineString' as const, coordinates: [[72.8777, 19.076], [73.8567, 18.5204]] },
    },
    {
      type: 'Feature' as const,
      properties: { label: 'Pune – Bengaluru' },
      geometry: { type: 'LineString' as const, coordinates: [[73.8567, 18.5204], [77.5946, 12.9716]] },
    },
    {
      type: 'Feature' as const,
      properties: { label: 'Pune – Hyderabad' },
      geometry: { type: 'LineString' as const, coordinates: [[73.8567, 18.5204], [78.4867, 17.385]] },
    },
    {
      type: 'Feature' as const,
      properties: { label: 'Pune – Chennai' },
      geometry: { type: 'LineString' as const, coordinates: [[73.8567, 18.5204], [80.2707, 13.0827]] },
    },
  ],
};

// Approximate Pune Metropolitan Region boundary (illustrative geographic extent)
export const PUNE_BOUNDARY_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: { name: 'Pune Metropolitan Basin (Illustrative Boundary)' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [73.705, 18.615],
            [73.745, 18.645],
            [73.825, 18.638],
            [73.92, 18.625],
            [74.015, 18.598],
            [74.028, 18.545],
            [73.988, 18.488],
            [73.925, 18.445],
            [73.855, 18.432],
            [73.785, 18.452],
            [73.742, 18.498],
            [73.708, 18.555],
            [73.705, 18.615],
          ],
        ],
      },
    },
  ],
};

// Mula, Mutha, and Pavana river corridors through Pune (illustrative hydrological alignment)
export const PUNE_RIVERS_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: { name: 'Mula River' },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [73.725, 18.582],
          [73.775, 18.568],
          [73.812, 18.556],
          [73.845, 18.548],
          [73.872, 18.545],
          [73.918, 18.548],
          [73.975, 18.544],
        ],
      },
    },
    {
      type: 'Feature' as const,
      properties: { name: 'Mutha River' },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [73.765, 18.458],
          [73.798, 18.486],
          [73.828, 18.51],
          [73.852, 18.526],
          [73.872, 18.545],
        ],
      },
    },
    {
      type: 'Feature' as const,
      properties: { name: 'Pavana River' },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [73.742, 18.636],
          [73.786, 18.606],
          [73.822, 18.578],
          [73.845, 18.548],
        ],
      },
    },
  ],
};

export function buildLocalitiesPointGeoJson(localities: PuneLocality[]) {
  return {
    type: 'FeatureCollection' as const,
    features: localities.map((loc) => ({
      type: 'Feature' as const,
      id: loc.id,
      properties: {
        id: loc.id,
        name: loc.name,
        subregion: loc.subregion,
        safetyIndex: loc.investmentSafetyIndex,
        waterStress: loc.water.waterStressScore,
        floodRisk: 100 - (loc.hazards.find((h) => h.id === 'floodRisk')?.safetySubscore ?? 70),
        aqi: loc.environment.aqiAnnualAvg,
        seismicRisk: 100 - (loc.hazards.find((h) => h.id === 'seismicRisk')?.safetySubscore ?? 70),
        rainfall: loc.environment.annualRainfallMm,
        landslideRisk: 100 - (loc.hazards.find((h) => h.id === 'landslideRisk')?.safetySubscore ?? 85),
        fairSqft: loc.valuation.fairPricePerSqft,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: loc.coordinates,
      },
    })),
  };
}

export function buildLocalitiesPolygonGeoJson(localities: PuneLocality[]) {
  return {
    type: 'FeatureCollection' as const,
    features: localities.map((loc) => ({
      type: 'Feature' as const,
      id: loc.id,
      properties: {
        id: loc.id,
        name: loc.name,
        safetyIndex: loc.investmentSafetyIndex,
        waterStress: loc.water.waterStressScore,
        floodRisk: 100 - (loc.hazards.find((h) => h.id === 'floodRisk')?.safetySubscore ?? 70),
        aqi: loc.environment.aqiAnnualAvg,
        seismicRisk: 100 - (loc.hazards.find((h) => h.id === 'seismicRisk')?.safetySubscore ?? 70),
        rainfall: loc.environment.annualRainfallMm,
        landslideRisk: 100 - (loc.hazards.find((h) => h.id === 'landslideRisk')?.safetySubscore ?? 85),
      },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [loc.polygon],
      },
    })),
  };
}

export function buildLocalityNetworkGeoJson(localities: PuneLocality[]) {
  const pairs: [string, string][] = [
    ['hinjewadi', 'baner'],
    ['baner', 'aundh'],
    ['aundh', 'kothrud'],
    ['kothrud', 'katraj'],
    ['aundh', 'yerwada'],
    ['yerwada', 'viman-nagar'],
    ['viman-nagar', 'kharadi'],
    ['kharadi', 'wagholi'],
    ['kharadi', 'hadapsar'],
    ['hadapsar', 'katraj'],
  ];

  const byId = new Map(localities.map((l) => [l.id, l]));
  return {
    type: 'FeatureCollection' as const,
    features: pairs
      .map(([a, b]) => {
        const locA = byId.get(a);
        const locB = byId.get(b);
        if (!locA || !locB) return null;
        return {
          type: 'Feature' as const,
          properties: { pair: `${a}-${b}` },
          geometry: {
            type: 'LineString' as const,
            coordinates: [locA.coordinates, locB.coordinates],
          },
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null),
  };
}
