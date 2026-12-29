/**
 * Analytic Hierarchy Process (AHP) Engine
 * Implements Saaty's pairwise comparison scale (1-9), principal eigenvector
 * power-iteration weighting, and Consistency Ratio (CR < 0.10) verification.
 */

export interface AhpCriterionMeta {
  id: 'waterStress' | 'floodRisk' | 'airQuality' | 'seismicRisk' | 'rainfallExtreme' | 'landslideRisk';
  label: string;
  shortLabel: string;
}

export const AHP_CRITERIA: AhpCriterionMeta[] = [
  { id: 'waterStress', label: 'Water Stress & Groundwater', shortLabel: 'Water Stress' },
  { id: 'floodRisk', label: 'Flood & Drainage Risk', shortLabel: 'Flood Risk' },
  { id: 'airQuality', label: 'Air Quality (AQI)', shortLabel: 'Air Quality' },
  { id: 'seismicRisk', label: 'Seismic & Tectonic', shortLabel: 'Seismic' },
  { id: 'rainfallExtreme', label: 'Monsoon & Rainfall', shortLabel: 'Rainfall' },
  { id: 'landslideRisk', label: 'Slope & Landslide', shortLabel: 'Landslide' },
];

// Saaty Random Consistency Index (RI) for n = 1..10
const SAATY_RI: Record<number, number> = {
  1: 0,
  2: 0,
  3: 0.58,
  4: 0.9,
  5: 1.12,
  6: 1.24,
  7: 1.32,
  8: 1.41,
  9: 1.45,
  10: 1.49,
};

// Default TERRASCORE Pune Baseline Pairwise Matrix (6x6)
// Prioritises Water Stress (dominant Deccan Trap challenge) and Flood/AQI exposure
export const DEFAULT_SAATY_MATRIX: number[][] = [
  [1, 2, 3, 4, 4, 6],       // Water Stress
  [1 / 2, 1, 2, 3, 3, 5],   // Flood Risk
  [1 / 3, 1 / 2, 1, 2, 2, 4], // Air Quality
  [1 / 4, 1 / 3, 1 / 2, 1, 1.5, 3], // Seismic
  [1 / 4, 1 / 3, 1 / 2, 1 / 1.5, 1, 2], // Rainfall
  [1 / 6, 1 / 5, 1 / 4, 1 / 3, 1 / 2, 1], // Landslide
];

export interface AhpResult {
  weights: number[];
  lambdaMax: number;
  consistencyIndex: number;
  consistencyRatio: number;
  isConsistent: boolean;
}

export function computeAhpEigenvector(matrix: number[][]): AhpResult {
  const n = matrix.length;
  let vector = new Array(n).fill(1 / n);

  // Power iteration for principal right eigenvector
  for (let iter = 0; iter < 40; iter++) {
    const next = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        next[i] += matrix[i][j] * vector[j];
      }
    }
    const sum = next.reduce((acc, val) => acc + val, 0);
    vector = next.map((v) => v / (sum || 1));
  }

  // Compute lambdaMax = average((A * w)_i / w_i)
  const aw = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      aw[i] += matrix[i][j] * vector[j];
    }
  }
  const lambdaMax =
    aw.reduce((acc, val, i) => acc + val / (vector[i] || 1e-9), 0) / n;

  const ci = n > 1 ? (lambdaMax - n) / (n - 1) : 0;
  const ri = SAATY_RI[n] ?? 1.24;
  const cr = ri > 0 ? ci / ri : 0;

  return {
    weights: vector,
    lambdaMax: Number(lambdaMax.toFixed(4)),
    consistencyIndex: Number(ci.toFixed(4)),
    consistencyRatio: Number(cr.toFixed(4)),
    isConsistent: cr < 0.1,
  };
}

export const DEFAULT_AHP_RESULT = computeAhpEigenvector(DEFAULT_SAATY_MATRIX);
