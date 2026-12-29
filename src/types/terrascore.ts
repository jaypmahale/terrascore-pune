export type DataIntegrityStatus = 'DEMO_DATASET' | 'SIMULATED_MODEL' | 'LIVE_API';

export type AppSectionId =
  | 'overview'
  | 'explore'
  | 'location'
  | 'compare'
  | 'water'
  | 'valuation'
  | 'outlook'
  | 'reports';

export type MapStyleMode = '2d' | 'satellite' | 'terrain';

export type RiskOverlayLayer =
  | 'none'
  | 'water_stress'
  | 'flood_risk'
  | 'air_quality'
  | 'seismic_risk'
  | 'rainfall'
  | 'landslide';

export interface HazardDimensionScore {
  id: 'waterStress' | 'floodRisk' | 'airQuality' | 'seismicRisk' | 'rainfallExtreme' | 'landslideRisk';
  label: string;
  safetySubscore: number; // 0-100 where higher = safer
  ahpWeight: number;      // Principal eigenvector weight summing to 1.0
  weightedContribution: number;
  rawMetric: string;
  status: 'Favourable' | 'Moderate' | 'Elevated' | 'Critical';
  source: string;
}

export interface GroundwaterProfile {
  preMonsoonMbgl: number;
  postMonsoonMbgl: number;
  annualDrawdownMYr: number;
  aquiferType: string;
  cgwbCategory: 'Safe' | 'Semi-Critical' | 'Critical' | 'Over-Exploited';
  tankerDependencePct: number;
  pmcPipelineCoveragePct: number;
  perCapitaLpcd: number | null; // null if ward-level data unpublished
  nearestReservoir: string;
  reservoirStoragePct: number;
  waterStressScore: number; // 0-100 (higher = higher stress)
  waterSafetySubscore: number; // 0-100 (higher = safer)
  historicalMbgl: { year: number; preMonsoon: number; postMonsoon: number }[];
  forecastMbgl: { year: number; projected: number; lower95: number; upper95: number }[];
}

export interface EnvironmentalMetrics {
  seismicZone: string;
  pgaG: number; // Peak Ground Acceleration
  cycloneStatus: string;
  aqiAnnualAvg: number;
  aqiWinterPeak: number;
  annualRainfallMm: number;
  floodZoneStatus: string;
  landslideExposure: 'Very Low' | 'Low' | 'Moderate';
  elevationM: number;
  riverProximityKm: number;
  aqiHistory: { year: number; aqi: number }[];
  aqiForecast: { year: number; projected: number; lower95: number; upper95: number }[];
}

export interface ShapFeatureContribution {
  feature: string;
  impactInrPerSqft: number;
  humanNote: string;
}

export interface ValuationBaseline {
  fairPricePerSqft: number;
  typicalAskingPerSqft: number;
  predictionIntervalPct: number; // e.g., +/- 7.5%
  modelR2Demo: number;
  baseValuePerSqft: number;
  shapContributions: ShapFeatureContribution[];
  caveat: string;
}

export interface ForecastSeriesPoint {
  year: number;
  historical?: number;
  projected?: number;
  lower95?: number;
  upper95?: number;
}

export interface EngineVerdictData {
  actionLabel: string;
  headline: string;
  summary: string;
  homebuyerNote: string;
  investorNote: string;
  topReasons: string[];
  ahpSafetyScore?: number;
}

export interface InvestmentBriefData {
  headlineVerdict: string;
  archetypeLabel?: string;
  executiveSummary: string;
  strengths: string[];
  environmentalRisks: string[];
  waterOutlookSummary: string;
  valuationInterpretation: string;
  longTermOutlook: string;
  considerations: string[];
  infrastructureSummary?: string;
  marketSpreadNote?: string;
  confidenceLevel: string;
  engineVerdict?: EngineVerdictData;
}

export interface PuneLocality {
  id: string;
  name: string;
  subregion: string;
  wardTag: string;
  coordinates: [number, number]; // [lng, lat]
  polygon: [number, number][];     // Closed ring for locality polygon
  tagline: string;
  summary: string;
  investmentSafetyIndex: number; // 0-100 composite AHP score
  safetyBand: 'High Resilience' | 'Balanced Profile' | 'Elevated Watch' | 'High Stress Watch';
  ahpConsistencyRatio: number; // Must be < 0.10
  dataStatus: DataIntegrityStatus;
  lastUpdated: string;
  dataQualityNote: string;
  sources: string[];
  hazards: HazardDimensionScore[];
  water: GroundwaterProfile;
  environment: EnvironmentalMetrics;
  valuation: ValuationBaseline;
  waterStressForecast: ForecastSeriesPoint[];
  brief: InvestmentBriefData;
  engineVerdict?: EngineVerdictData;
  liveTelemetry?: BackendLocalitySummary;
}

export interface BackendHealth {
  status: string;
  service: string;
  properties_count: number;
  wards_count: number;
  model_loaded: boolean;
  wards_geojson_available: boolean;
}

export interface BackendLocalitySummary {
  localityId: string;
  propertyCount: number;
  matchedWards: string[];
  avgAskingLakhs: number;
  avgPredictedFairLakhs: number;
  avgSyntheticIgrLakhs?: number;
  avgAskingPerSqft: number;
  avgFairPerSqft: number;
  avgWaterScarcityIndex: number;
  avgGroundwaterDepthM: number;
  preMonsoonMbgl?: number;
  postMonsoonMbgl?: number;
  avgDepletionRateM: number;
  crisisZonePct: number;
  cgwbCategory?: GroundwaterProfile['cgwbCategory'];
  aquiferType?: string;
  nearestReservoir?: string;
  reservoirStoragePct?: number;
  elevationM?: number;
  landslideExposure?: 'Very Low' | 'Low' | 'Moderate';
  landslideSafetySubscore?: number;
  landslideNote?: string;
  aqiExcludedYears?: number[];
  gwSourceNote?: string;
  waterHistory?: { year: number; preMonsoon: number; postMonsoon: number }[];
  waterForecast?: { year: number; projected: number; lower95: number; upper95: number }[];
  waterStressForecast?: ForecastSeriesPoint[];
  avgAqi: number;
  avgPm25: number;
  aqiWinterPeak?: number;
  aqiStationName?: string;
  aqiHistory?: { year: number; aqi: number }[];
  aqiForecast?: { year: number; projected: number; lower95: number; upper95: number }[];
  annualRainfallMm?: number;
  maxDailyRainMm?: number;
  riverProximityKm?: number;
  floodSafetySubscore?: number;
  rainfallSafetySubscore?: number;
  avgMetroKm: number;
  avgUpcomingMetroKm: number;
  avgItParkKm: number;
  avgHospitalKm: number;
  avgSchoolKm: number;
  avgBuilderComplaints: number;
  avgBuilderRiskScore?: number;
  wardPopulation?: number;
  modelR2?: number;
  predictionIntervalPct?: number;
  shapContributions?: ShapFeatureContribution[];
  engineVerdict?: EngineVerdictData;
  structuredBrief?: InvestmentBriefData;
}

export interface PunePropertyItem {
  name_property: string;
  location: string;
  name: string;
  area_sqft: number;
  bhk: number;
  bathroom: number;
  price_lakhs: number;
  predicted_fair_price: number;
  percent_diff: number;
  synthetic_igr_registered_price_lakhs: number;
  latitude: number;
  longitude: number;
  water_scarcity_index: number;
  is_water_crisis_zone: number;
  avg_water_level_m: number;
  avg_level_change_m: number;
  avg_aqi: number;
  avg_pm25: number;
  max_daily_rain_mm: number;
  dist_metro_km: number;
  nearest_metro: string;
  dist_upcoming_metro_km: number;
  nearest_upcoming_metro: string;
  dist_nearest_it_park_km: number;
  nearest_it_park: string;
  dist_top_hospital_km: number;
  nearest_top_hospital: string;
  dist_top_school_km: number;
  nearest_top_school: string;
  builder_tier: number;
  risk_score: number;
  total_complaints: number;
}

export interface OllamaRationaleResponse {
  status: 'OLLAMA_LIVE' | 'OLLAMA_UNAVAILABLE';
  model: string;
  subject: string;
  audit: string | null;
  detail?: string;
}

export interface ValuationRequest {
  localityId: string;
  propertyType: 'Apartment' | 'Row House' | 'Villa';
  areaSqft: number;
  buildingAgeYears: number;
  floorNumber: number;
  metroDistanceKm: number;
  askingPriceTotalInr: number;
  propertyName?: string;
}

export interface ValuationResponse {
  dataStatus: DataIntegrityStatus;
  localityName: string;
  askingPriceTotalInr: number;
  askingPerSqft: number;
  estimatedFairTotalInr: number;
  estimatedFairPerSqft: number;
  intervalLowInr: number;
  intervalHighInr: number;
  differencePct: number;
  verdict: 'UNDERPRICED' | 'FAIRLY PRICED' | 'OVERPRICED';
  confidenceLabel: string;
  caveats: string[];
  shapBreakdown: ShapFeatureContribution[];
  baseValuePerSqft: number;
  syntheticIgrLakhs?: number | null;
  propertyMeta?: {
    name: string | null;
    ward: string;
    areaSqft: number;
    nearestMetro: string;
    distMetroKm: number;
    nearestItPark: string;
    distItParkKm: number;
  };
  engineVerdict?: EngineVerdictData;
}

export interface RagStatusResponse {
  documentsIndexed: number;
  chromaReady: boolean;
  chromaCount: number;
  retrievalMode: 'CHROMA_NOMIC_EMBED' | 'TFIDF_HYBRID_FALLBACK';
  ollamaRunning: boolean;
  llmModel: string;
  llmInstalled: boolean;
  embedModel: string;
  embedInstalled: boolean;
}

export interface RagSourcePropertyCard {
  name_property: string;
  location: string;
  ward: string;
  area_sqft: number;
  bhk: number;
  price_lakhs: number;
  predicted_fair_price: number;
  percent_diff: number;
  synthetic_igr_lakhs: number;
  water_scarcity_index: number;
  is_water_crisis_zone: boolean;
  avg_aqi: number;
  dist_metro_km: number;
}

export interface RagChatResponse {
  status: 'RAG_OLLAMA_LIVE' | 'RAG_INSTANT_VERIFIED' | 'RETRIEVAL_ONLY_OLLAMA_OFFLINE' | 'BACKEND_OFFLINE';
  model: string;
  retrievalMode: string;
  answer: string;
  analyticalNotes: string[];
  sources: RagSourcePropertyCard[];
  detail?: string;
}
