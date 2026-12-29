/**
 * Real OpenStreetMap Overpass API Client for TERRASCORE
 * Fetches:
 *  1. Actual building footprints + height / building:levels tags for 3D extrusion
 *  2. Actual Mula, Mutha, and Pavana river centerlines inside Pune Metropolitan Basin
 */

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function queryOverpass(ql: string): Promise<{ elements?: any[] } | null> {
  for (const url of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 9000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(ql)}`,
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (res.ok) {
        return (await res.json()) as { elements?: any[] };
      }
    } catch {
      // Try secondary mirror
    }
  }
  return null;
}

const buildingCache = new Map<string, GeoJSON.FeatureCollection>();
let cachedRivers: GeoJSON.FeatureCollection | null = null;

export async function fetchOsmBuildingsInBounds(bounds: {
  south: number;
  west: number;
  north: number;
  east: number;
}): Promise<GeoJSON.FeatureCollection | null> {
  const s = Number(bounds.south.toFixed(3));
  const w = Number(bounds.west.toFixed(3));
  const n = Number(bounds.north.toFixed(3));
  const e = Number(bounds.east.toFixed(3));
  const key = `${s},${w},${n},${e}`;
  if (buildingCache.has(key)) return buildingCache.get(key) ?? null;

  // Keep Overpass bbox compact (< ~0.04 deg span) for crisp fast responses
  const spanLat = Math.min(0.035, Math.max(0.008, n - s));
  const spanLon = Math.min(0.045, Math.max(0.008, e - w));
  const midLat = (s + n) / 2;
  const midLon = (w + e) / 2;
  const bs = (midLat - spanLat / 2).toFixed(4);
  const bn = (midLat + spanLat / 2).toFixed(4);
  const bw = (midLon - spanLon / 2).toFixed(4);
  const be = (midLon + spanLon / 2).toFixed(4);

  const ql = `[out:json][timeout:12];way["building"](${bs},${bw},${bn},${be});out geom 650;`;
  const data = await queryOverpass(ql);
  if (!data?.elements?.length) return null;

  const features: GeoJSON.Feature[] = [];
  for (const el of data.elements) {
    if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 4) continue;
    const coords = el.geometry.map((pt: { lon: number; lat: number }) => [pt.lon, pt.lat]);
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      coords.push(first);
    }

    const tags = el.tags || {};
    const parsedHeight = parseFloat(String(tags.height || '').replace(/[^\d.]/g, ''));
    const parsedLevels = parseFloat(String(tags['building:levels'] || '').replace(/[^\d.]/g, ''));
    const height = Number.isFinite(parsedHeight) && parsedHeight > 2
      ? parsedHeight
      : Number.isFinite(parsedLevels) && parsedLevels > 0
        ? Math.round(parsedLevels * 3.2)
        : 10; // Standard OSM 3-floor fallback only when way lacks height tag

    features.push({
      type: 'Feature',
      properties: {
        id: el.id,
        name: tags.name || tags['addr:housename'] || 'OSM Building',
        height,
        base: 0,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [coords],
      },
    });
  }

  const fc: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features };
  buildingCache.set(key, fc);
  return fc;
}

export async function fetchOsmPuneRivers(): Promise<GeoJSON.FeatureCollection | null> {
  if (cachedRivers) return cachedRivers;

  const ql = `[out:json][timeout:12];(way["waterway"="river"]["name"~"Mula|Mutha|Pavana",i](18.40,73.68,18.66,74.02););out geom;`;
  const data = await queryOverpass(ql);
  if (!data?.elements?.length) return null;

  const features: GeoJSON.Feature[] = [];
  for (const el of data.elements) {
    if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
    features.push({
      type: 'Feature',
      properties: { name: el.tags?.name || 'River' },
      geometry: {
        type: 'LineString',
        coordinates: el.geometry.map((pt: { lon: number; lat: number }) => [pt.lon, pt.lat]),
      },
    });
  }

  if (!features.length) return null;
  cachedRivers = { type: 'FeatureCollection', features };
  return cachedRivers;
}
