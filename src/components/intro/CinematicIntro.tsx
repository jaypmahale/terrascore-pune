import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import gsap from 'gsap';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowRight, Compass, MapPin, ShieldCheck, X } from 'lucide-react';
import {
  INDIA_CENTER,
  INDIA_NETWORK_ARCS_GEOJSON,
  INDIA_NETWORK_NODES,
  PUNE_BOUNDARY_GEOJSON,
  PUNE_CENTER,
  PUNE_RIVERS_GEOJSON,
  buildLocalitiesPointGeoJson,
  buildLocalitiesPolygonGeoJson,
  buildLocalityNetworkGeoJson,
} from '../../data/puneGeoJson';
import { buildMapStyle } from '../../services/mapConfig';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { PuneLocality } from '../../types/terrascore';
import type { IntroStage } from '../../hooks/useIntroState';
import { Button } from '../ui/Button';
import { DataBadge } from '../ui/DataBadge';

interface CinematicIntroProps {
  stage: Exclude<IntroStage, 'dashboard'>;
  setStage: (stage: IntroStage) => void;
  localities: PuneLocality[];
  onComplete: (selectedLocalityId?: string, targetSection?: 'overview' | 'location') => void;
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({
  stage,
  setStage,
  localities,
  onComplete,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const contourSvgRef = useRef<SVGSVGElement>(null);

  const reducedMotion = useReducedMotion();
  const [mapReady, setMapReady] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [isFlyingToPune, setIsFlyingToPune] = useState(false);
  const [hoveredLocId, setHoveredLocId] = useState<string | null>(null);
  const [previewLocId, setPreviewLocId] = useState<string | null>(null);

  const previewLocality = useMemo(
    () => localities.find((l) => l.id === previewLocId) ?? null,
    [localities, previewLocId]
  );

  const hoveredLocality = useMemo(
    () => localities.find((l) => l.id === hoveredLocId) ?? null,
    [localities, hoveredLocId]
  );

  // Initialize MapLibre GL canvas for real India -> Maharashtra -> Pune camera flight
  useEffect(() => {
    if (!mapContainerRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: buildMapStyle('2d'),
        center: stage === 'pune' ? PUNE_CENTER : INDIA_CENTER,
        zoom: stage === 'pune' ? 11.35 : 4.15,
        pitch: stage === 'pune' ? 36 : 12,
        bearing: stage === 'pune' ? -10 : -3,
        interactive: stage === 'pune',
        attributionControl: false,
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    mapRef.current = map;

    map.on('error', () => {
      // Tile network failures shouldn't crash; fallback grid handles visual continuity
    });

    map.on('load', () => {
      // 1. India Network Arcs & Nodes
      map.addSource('india-arcs', {
        type: 'geojson',
        data: INDIA_NETWORK_ARCS_GEOJSON,
      });
      map.addLayer({
        id: 'india-arcs-line',
        type: 'line',
        source: 'india-arcs',
        paint: {
          'line-color': '#356B50',
          'line-width': 1.4,
          'line-opacity': stage === 'india' ? 0.55 : 0.1,
          'line-dasharray': [2, 2],
        },
      });

      map.addSource('india-nodes', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: INDIA_NETWORK_NODES.map((n) => ({
            type: 'Feature',
            properties: { name: n.name, isPune: n.id === 'pune' },
            geometry: { type: 'Point', coordinates: n.coords },
          })),
        },
      });
      map.addLayer({
        id: 'india-nodes-circle',
        type: 'circle',
        source: 'india-nodes',
        paint: {
          'circle-radius': ['case', ['get', 'isPune'], 7, 4],
          'circle-color': ['case', ['get', 'isPune'], '#356B50', '#202923'],
          'circle-stroke-color': '#F0F1EC',
          'circle-stroke-width': 2,
          'circle-opacity': stage === 'india' ? 0.9 : 0.15,
        },
      });

      // 2. Pune Basin Boundary & Mula-Mutha Rivers
      map.addSource('pune-boundary', {
        type: 'geojson',
        data: PUNE_BOUNDARY_GEOJSON,
      });
      map.addLayer({
        id: 'pune-boundary-fill',
        type: 'fill',
        source: 'pune-boundary',
        paint: {
          'fill-color': '#B7C2B8',
          'fill-opacity': stage === 'pune' ? 0.16 : 0,
        },
      });
      map.addLayer({
        id: 'pune-boundary-line',
        type: 'line',
        source: 'pune-boundary',
        paint: {
          'line-color': '#356B50',
          'line-width': 2,
          'line-opacity': stage === 'pune' ? 0.85 : 0,
          'line-dasharray': [4, 2],
        },
      });

      map.addSource('pune-rivers', {
        type: 'geojson',
        data: PUNE_RIVERS_GEOJSON,
      });
      map.addLayer({
        id: 'pune-rivers-line',
        type: 'line',
        source: 'pune-rivers',
        paint: {
          'line-color': '#718D9A',
          'line-width': 2.6,
          'line-opacity': stage === 'pune' ? 0.72 : 0,
        },
      });

      // 3. Locality Network & Polygons & Markers
      map.addSource('pune-network', {
        type: 'geojson',
        data: buildLocalityNetworkGeoJson(localities),
      });
      map.addLayer({
        id: 'pune-network-line',
        type: 'line',
        source: 'pune-network',
        paint: {
          'line-color': '#8B9B8D',
          'line-width': 1.2,
          'line-opacity': stage === 'pune' ? 0.55 : 0,
          'line-dasharray': [2, 2],
        },
      });

      map.addSource('pune-localities-poly', {
        type: 'geojson',
        data: buildLocalitiesPolygonGeoJson(localities),
        promoteId: 'id',
      });
      map.addLayer({
        id: 'pune-localities-fill',
        type: 'fill',
        source: 'pune-localities-poly',
        paint: {
          'fill-color': '#356B50',
          'fill-opacity': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            0.26,
            ['boolean', ['feature-state', 'hover'], false],
            0.18,
            0.05,
          ],
        },
      });
      map.addLayer({
        id: 'pune-localities-outline',
        type: 'line',
        source: 'pune-localities-poly',
        paint: {
          'line-color': '#356B50',
          'line-width': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            2.4,
            ['boolean', ['feature-state', 'hover'], false],
            1.8,
            0.8,
          ],
          'line-opacity': stage === 'pune' ? 0.75 : 0,
        },
      });

      map.addSource('pune-localities-pts', {
        type: 'geojson',
        data: buildLocalitiesPointGeoJson(localities),
        promoteId: 'id',
      });
      map.addLayer({
        id: 'pune-localities-circles',
        type: 'circle',
        source: 'pune-localities-pts',
        paint: {
          'circle-radius': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            10,
            ['boolean', ['feature-state', 'hover'], false],
            9,
            6.5,
          ],
          'circle-color': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            '#202923',
            '#356B50',
          ],
          'circle-stroke-color': '#F0F1EC',
          'circle-stroke-width': 2.2,
          'circle-opacity': stage === 'pune' ? 1 : 0,
        },
      });

      map.addLayer({
        id: 'pune-localities-labels',
        type: 'symbol',
        source: 'pune-localities-pts',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
          'text-size': 11,
          'text-offset': [0, 1.35],
          'text-anchor': 'top',
        },
        paint: {
          'text-color': '#202923',
          'text-halo-color': '#F0F1EC',
          'text-halo-width': 1.8,
          'text-opacity': stage === 'pune' ? 1 : 0,
        },
      });

      // Interactive hover & click handlers on Pune locality points
      let currentHover: string | null = null;
      map.on('mouseenter', 'pune-localities-circles', (e) => {
        map.getCanvas().style.cursor = 'pointer';
        const feat = e.features?.[0];
        const id = feat?.properties?.id as string | undefined;
        if (id) {
          if (currentHover && currentHover !== id) {
            map.setFeatureState({ source: 'pune-localities-pts', id: currentHover }, { hover: false });
            map.setFeatureState({ source: 'pune-localities-poly', id: currentHover }, { hover: false });
          }
          currentHover = id;
          map.setFeatureState({ source: 'pune-localities-pts', id }, { hover: true });
          map.setFeatureState({ source: 'pune-localities-poly', id }, { hover: true });
          setHoveredLocId(id);
        }
      });

      map.on('mouseleave', 'pune-localities-circles', () => {
        map.getCanvas().style.cursor = '';
        if (currentHover) {
          map.setFeatureState({ source: 'pune-localities-pts', id: currentHover }, { hover: false });
          map.setFeatureState({ source: 'pune-localities-poly', id: currentHover }, { hover: false });
          currentHover = null;
        }
        setHoveredLocId(null);
      });

      map.on('click', 'pune-localities-circles', (e) => {
        const id = e.features?.[0]?.properties?.id as string | undefined;
        if (id) {
          setPreviewLocId(id);
          const loc = localities.find((l) => l.id === id);
          if (loc) {
            map.easeTo({ center: loc.coordinates, zoom: 12.1, duration: 750 });
          }
        }
      });

      setMapReady(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [localities]);

  // Sync selected and hovered locality highlight in MapLibre
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    localities.forEach((loc) => {
      const selected = loc.id === previewLocId;
      const hover = loc.id === hoveredLocId;
      try {
        map.setFeatureState({ source: 'pune-localities-pts', id: loc.id }, { selected, hover });
        map.setFeatureState({ source: 'pune-localities-poly', id: loc.id }, { selected, hover });
      } catch {
        // Ignore before source ready
      }
    });
  }, [previewLocId, hoveredLocId, localities, mapReady]);

  // GSAP choreographed Stage 1 wordmark + contour reveal, then automatic India -> Maharashtra -> Pune camera flight
  useEffect(() => {
    if (stage !== 'india') return;

    const ctx = gsap.context(() => {
      if (!reducedMotion && wordmarkRef.current) {
        const letters = wordmarkRef.current.querySelectorAll('.ts-letter');
        gsap.fromTo(
          letters,
          { y: 36, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.75, stagger: 0.045, ease: 'power3.out', delay: 0.2 }
        );
      }
      if (!reducedMotion && contourSvgRef.current) {
        const paths = contourSvgRef.current.querySelectorAll('path');
        paths.forEach((p, idx) => {
          const length = p.getTotalLength ? p.getTotalLength() : 600;
          gsap.set(p, { strokeDasharray: length, strokeDashoffset: length });
          gsap.to(p, {
            strokeDashoffset: 0,
            duration: 2.2,
            delay: 0.15 + idx * 0.14,
            ease: 'power2.out',
          });
        });
      }
    });

    const flightDelayMs = reducedMotion ? 1200 : 4400;
    const timer = window.setTimeout(() => {
      triggerFlightToPune();
    }, flightDelayMs);

    return () => {
      ctx.revert();
      window.clearTimeout(timer);
    };
  }, [stage, reducedMotion]);

  const revealPuneLayers = () => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    try {
      map.setPaintProperty('india-arcs-line', 'line-opacity', 0.08);
      map.setPaintProperty('india-nodes-circle', 'circle-opacity', 0.15);
      map.setPaintProperty('pune-boundary-fill', 'fill-opacity', 0.16);
      map.setPaintProperty('pune-boundary-line', 'line-opacity', 0.85);
      map.setPaintProperty('pune-rivers-line', 'line-opacity', 0.72);
      map.setPaintProperty('pune-network-line', 'line-opacity', 0.55);
      map.setPaintProperty('pune-localities-outline', 'line-opacity', 0.78);
      map.setPaintProperty('pune-localities-circles', 'circle-opacity', 1);
      map.setPaintProperty('pune-localities-labels', 'text-opacity', 1);
    } catch {
      // Layers still initializing
    }
  };

  const triggerFlightToPune = () => {
    if (isFlyingToPune) return;
    setIsFlyingToPune(true);

    const map = mapRef.current;
    if (!map || webglFallback) {
      setStage('pune');
      setIsFlyingToPune(false);
      return;
    }

    // Two-beat geographic zoom: India -> Western India/Maharashtra -> Pune
    map.flyTo({
      center: PUNE_CENTER,
      zoom: 11.35,
      pitch: 36,
      bearing: -10,
      speed: reducedMotion ? 3.5 : 0.85,
      curve: 1.55,
      essential: true,
    });

    const onMoveEnd = () => {
      map.off('moveend', onMoveEnd);
      revealPuneLayers();
      map.dragPan.enable();
      map.scrollZoom.enable();
      setStage('pune');
      setIsFlyingToPune(false);
    };

    map.on('moveend', onMoveEnd);
    // Safety timeout in case moveend doesn't fire under reduced motion
    window.setTimeout(() => {
      revealPuneLayers();
      setStage('pune');
      setIsFlyingToPune(false);
    }, reducedMotion ? 500 : 3400);
  };

  // Ensure Pune layers are visible when entering Stage 2 directly
  useEffect(() => {
    if (stage === 'pune' && mapReady) {
      revealPuneLayers();
      mapRef.current?.dragPan.enable();
      mapRef.current?.scrollZoom.enable();
    }
  }, [stage, mapReady]);

  const brandLetters = 'TERRASCORE'.split('');

  return (
    <div className="relative w-full min-h-screen overflow-hidden bg-soft-white">
      {/* Live MapLibre GL JS Geographic Canvas */}
      <div
        ref={mapContainerRef}
        className="absolute inset-0 w-full h-full"
        aria-hidden={stage === 'india'}
      />

      {/* Fallback SVG Topographic Map when WebGL is unavailable */}
      {webglFallback && (
        <div className="absolute inset-0 bg-[#E6EBE3] bg-cartographic-grid flex items-center justify-center">
          <div className="text-center px-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-forest-green mb-2">
              2D Cartographic Fallback Mode
            </p>
            <p className="text-xs text-deep-ink/70 max-w-md">
              WebGL hardware acceleration is unavailable in this environment. Displaying editorial topographic grid.
            </p>
          </div>
        </div>
      )}

      {/* Subtle natural gradient scrim for crisp editorial legibility (never dark/opaque) */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          stage === 'india'
            ? 'bg-gradient-to-b from-soft-white/75 via-soft-white/35 to-soft-white/80'
            : 'bg-gradient-to-r from-soft-white/90 via-soft-white/35 to-transparent'
        }`}
      />

      {/* Topographic SVG Contours Overlay during India Stage */}
      {stage === 'india' && (
        <svg
          ref={contourSvgRef}
          viewBox="0 0 1440 900"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M-60,210 C220,160 440,340 720,250 C980,170 1180,290 1500,190"
            fill="none"
            stroke="#356B50"
            strokeWidth="1.2"
          />
          <path
            d="M-60,340 C260,280 510,460 790,370 C1040,290 1230,410 1500,320"
            fill="none"
            stroke="#8B9B8D"
            strokeWidth="1"
          />
          <path
            d="M-60,520 C310,460 540,610 860,510 C1120,430 1280,560 1500,480"
            fill="none"
            stroke="#718D9A"
            strokeWidth="1"
          />
          <path
            d="M180,900 C320,680 580,620 790,460 C980,310 1120,170 1280,0"
            fill="none"
            stroke="#356B50"
            strokeWidth="0.9"
            strokeDasharray="4 6"
          />
        </svg>
      )}

      {/* Top Bar inside Intro: Telemetry + Skip Intro */}
      <div className="relative z-30 flex items-center justify-between px-6 sm:px-10 py-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 px-3 py-1 bg-[#FAFAF7]/90 border border-hairline text-[10px] font-mono tracking-[0.16em] uppercase text-deep-ink">
            <Compass className="w-3.5 h-3.5 text-forest-green" />
            {stage === 'india'
              ? isFlyingToPune
                ? 'CAMERA TRANSIT · INDIA → MAHARASHTRA → PUNE'
                : '21.20° N · 78.96° E · INDIAN SUBCONTINENT'
              : '18.52° N · 73.85° E · PUNE BASIN PILOT'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onComplete(undefined, 'overview')}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#FAFAF7]/95 border border-hairline hover:border-deep-ink/35 text-[11px] font-mono uppercase tracking-[0.12em] text-deep-ink transition-all hover:-translate-y-[1px]"
        >
          <span>Skip intro</span>
          <ArrowRight className="w-3.5 h-3.5 text-forest-green" />
        </button>
      </div>

      {/* STAGE 1 — INDIA INTRODUCTION */}
      <AnimatePresence mode="wait">
        {stage === 'india' && (
          <motion.div
            key="stage-india"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.55 }}
            className="relative z-20 flex flex-col justify-between min-h-[calc(100vh-84px)] px-6 sm:px-10 pb-10 pt-6 max-w-7xl mx-auto"
          >
            <div className="my-auto max-w-5xl">
              <div className="flex items-center gap-3 mb-5">
                <span className="w-8 h-[1px] bg-forest-green" />
                <span className="font-mono text-[11px] font-semibold tracking-[0.22em] uppercase text-deep-ink/75">
                  LOCATION · RISK · VALUE
                </span>
              </div>

              <div ref={wordmarkRef} className="overflow-hidden">
                <h1 className="font-editorial text-5xl sm:text-7xl md:text-8xl lg:text-[108px] tracking-tight text-deep-ink leading-[0.88] select-none">
                  {brandLetters.map((char, idx) => (
                    <span
                      key={idx}
                      className={`ts-letter inline-block ${
                        idx >= 5 ? 'text-forest-green' : 'text-deep-ink'
                      }`}
                    >
                      {char}
                    </span>
                  ))}
                </h1>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.85, duration: 0.6 }}
                className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-end"
              >
                <div className="md:col-span-7">
                  <p className="font-condensed-heading text-2xl sm:text-3xl text-deep-ink tracking-tight">
                    “SEE BEYOND THE PROPERTY.”
                  </p>
                  <p className="mt-2.5 text-sm sm:text-base text-deep-ink/80 max-w-xl leading-relaxed">
                    Understand the land. Discover the risks. Invest with insight.
                  </p>
                </div>

                <div className="md:col-span-5 flex flex-col sm:flex-row md:justify-end gap-3">
                  <Button
                    variant="chamfer"
                    size="lg"
                    showArrow
                    onClick={triggerFlightToPune}
                  >
                    {isFlyingToPune ? 'Zooming to Pune...' : 'Focus Maharashtra'}
                  </Button>
                </div>
              </motion.div>
            </div>

            {/* Bottom geographic pulse status */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-4 text-[11px] font-mono text-deep-ink/65">
              <div className="flex items-center gap-3">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-forest-green opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-forest-green" />
                </span>
                <span>PILOT CORRIDOR ACTIVE: PUNE METROPOLITAN REGION (10 LOCALITIES)</span>
              </div>
              <span>HYDROGEOLOGY · AHP SAFETY · HEDONIC + XGBOOST VALUATION</span>
            </div>
          </motion.div>
        )}

        {/* STAGE 2 — PUNE INTRODUCTION SCREEN */}
        {stage === 'pune' && (
          <motion.div
            key="stage-pune"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20 pointer-events-none flex flex-col justify-between min-h-[calc(100vh-84px)] px-6 sm:px-10 pb-8 pt-2 max-w-[1440px] mx-auto"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Editorial Heading Column */}
              <div className="lg:col-span-5 pointer-events-auto bg-[#F0F1EC]/92 backdrop-blur-[2px] border border-hairline p-6 sm:p-8 chamfer-tr shadow-editorial">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <span className="eyebrow-label">STAGE 02 · CITY CALIBRATION</span>
                  <DataBadge
                    status={localities[0]?.dataStatus === 'LIVE_API' ? 'LIVE_API' : 'DEMO_DATASET'}
                  />
                </div>

                <h1 className="font-editorial text-4xl sm:text-5xl xl:text-6xl text-deep-ink leading-[0.92]">
                  LET’S EXPLORE <br />
                  YOUR CITY. <br />
                  <span className="text-forest-green">PUNE, MAHARASHTRA.</span>
                </h1>

                <p className="mt-4 text-sm text-deep-ink/80 leading-relaxed">
                  Discover the neighbourhoods. Understand their risks. Explore their real-estate potential.
                </p>

                {/* Interactive Locality Pills */}
                <div className="mt-6 pt-5 border-t border-hairline">
                  <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-deep-ink/55 mb-2.5">
                    Select or click a locality marker on the map ({localities.length} pilot zones)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {localities.map((loc) => {
                      const active = previewLocId === loc.id || hoveredLocId === loc.id;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onMouseEnter={() => setHoveredLocId(loc.id)}
                          onMouseLeave={() => setHoveredLocId(null)}
                          onClick={() => {
                            setPreviewLocId(loc.id);
                            mapRef.current?.easeTo({
                              center: loc.coordinates,
                              zoom: 12.15,
                              duration: 700,
                            });
                          }}
                          className={`px-2.5 py-1 text-[11px] font-semibold border transition-all rounded-[2px] ${
                            active
                              ? 'bg-forest-green text-white border-forest-green'
                              : 'bg-[#FAFAF7] text-deep-ink border-hairline hover:border-forest-green/50'
                          }`}
                        >
                          {loc.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Primary CTA */}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button
                    variant="chamfer"
                    size="lg"
                    showArrow
                    onClick={() => onComplete(previewLocId ?? 'kothrud', 'overview')}
                  >
                    EXPLORE PUNE
                  </Button>
                  <button
                    type="button"
                    onClick={() => onComplete(previewLocId ?? 'kothrud', 'overview')}
                    className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.12em] text-deep-ink/65 hover:text-forest-green transition-colors px-2 py-2"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    Enter Workspace
                  </button>
                </div>
              </div>

              {/* Right Floating Hover / Click Preview Column */}
              <div className="lg:col-span-7 flex flex-col items-end gap-3">
                {hoveredLocality && !previewLocality && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="pointer-events-none bg-[#FAFAF7]/95 border border-hairline px-4 py-3 shadow-editorial max-w-xs"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-bold text-xs text-deep-ink">{hoveredLocality.name}</span>
                      <span className="font-mono text-xs font-semibold text-forest-green">
                        AHP {hoveredLocality.investmentSafetyIndex}/100
                      </span>
                    </div>
                    <p className="text-[11px] text-deep-ink/65 mt-1">{hoveredLocality.subregion}</p>
                  </motion.div>
                )}

                {previewLocality && (
                  <motion.div
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="pointer-events-auto bg-[#FAFAF7]/96 backdrop-blur-sm border border-deep-ink/15 p-5 sm:p-6 shadow-panel w-full max-w-md chamfer-tr"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="eyebrow-label">{previewLocality.wardTag}</span>
                        <h3 className="font-condensed-heading text-2xl text-deep-ink mt-1">
                          {previewLocality.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewLocId(null)}
                        aria-label="Close locality preview"
                        className="p-1 text-deep-ink/50 hover:text-deep-ink"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-deep-ink/75 mt-2 leading-relaxed">
                      {previewLocality.summary}
                    </p>

                    <div className="grid grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-hairline">
                      <div className="bg-soft-white p-2.5 border border-hairline">
                        <span className="block text-[9px] font-mono uppercase text-deep-ink/55">
                          Safety Index
                        </span>
                        <span className="font-mono text-base font-bold text-forest-green">
                          {previewLocality.investmentSafetyIndex}
                        </span>
                        <span className="text-[10px] text-deep-ink/50">/100</span>
                      </div>
                      <div className="bg-soft-white p-2.5 border border-hairline">
                        <span className="block text-[9px] font-mono uppercase text-deep-ink/55">
                          Water Stress
                        </span>
                        <span
                          className={`font-mono text-base font-bold ${
                            previewLocality.water.waterStressScore >= 60
                              ? 'text-muted-coral'
                              : 'text-dusty-blue'
                          }`}
                        >
                          {previewLocality.water.waterStressScore}
                        </span>
                        <span className="text-[10px] text-deep-ink/50">/100</span>
                      </div>
                      <div className="bg-soft-white p-2.5 border border-hairline">
                        <span className="block text-[9px] font-mono uppercase text-deep-ink/55">
                          {previewLocality.dataStatus === 'LIVE_API' ? 'XGBoost Fair Value' : 'Demo Fair Value'}
                        </span>
                        <span className="font-mono text-sm font-bold text-deep-ink">
                          ₹{previewLocality.valuation.fairPricePerSqft.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[9px] text-deep-ink/50">/sqft</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-deep-ink/60">
                        <ShieldCheck className="w-3.5 h-3.5 text-forest-green" />
                        {previewLocality.dataStatus === 'LIVE_API' ? 'LIVE BACKEND' : 'DEMO DATA'} · CR {previewLocality.ahpConsistencyRatio}
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        showArrow
                        onClick={() => onComplete(previewLocality.id, 'location')}
                      >
                        Intelligence Report
                      </Button>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>

            {/* Bottom Metadata Strip */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 bg-[#F0F1EC]/90 border border-hairline px-4 py-2.5 text-[11px] font-mono text-deep-ink/70">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-forest-green" />
                  10 Pilot Localities · Deccan Trap Basalt Basin
                </span>
              </div>
              <span>DRAG OR SCROLL MAP TO INSPECT GEOGRAPHY</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
