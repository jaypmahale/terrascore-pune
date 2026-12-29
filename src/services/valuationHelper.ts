import type { PuneLocality, ShapFeatureContribution, ValuationRequest, ValuationResponse } from '../types/terrascore';

/**
 * Illustrative Demo Valuation Helper
 * Simulates the Hedonic Log-Linear + XGBoost + SHAP pipeline structure
 * when the FastAPI /v1/valuation endpoint is not connected.
 * All outputs are clearly tagged SIMULATED_MODEL.
 */
export function simulatePropertyValuation(
  locality: PuneLocality,
  request: ValuationRequest
): ValuationResponse {
  const basePerSqft = locality.valuation.fairPricePerSqft;

  // Property-type adjustment
  const typeAdj =
    request.propertyType === 'Villa'
      ? 950
      : request.propertyType === 'Row House'
        ? 450
        : 0;

  // Age depreciation (nonlinear mild decay after 5 yrs)
  const ageAdj =
    request.buildingAgeYears <= 2
      ? 280
      : Math.round(-Math.min(1800, (request.buildingAgeYears - 2) * 85));

  // Floor premium for apartments
  const floorAdj =
    request.propertyType === 'Apartment'
      ? Math.round(Math.min(550, Math.max(-150, (request.floorNumber - 3) * 42)))
      : 0;

  // Metro / Transit accessibility delta relative to 1.5 km baseline
  const metroAdj = Math.round((1.5 - request.metroDistanceKm) * 260);

  const estimatedFairPerSqft = Math.max(
    3200,
    Math.round(basePerSqft + typeAdj + ageAdj + floorAdj + metroAdj)
  );
  const estimatedFairTotalInr = estimatedFairPerSqft * request.areaSqft;
  const askingPerSqft = Math.round(request.askingPriceTotalInr / Math.max(1, request.areaSqft));

  const intervalRatio = locality.valuation.predictionIntervalPct / 100;
  const intervalLowInr = Math.round(estimatedFairTotalInr * (1 - intervalRatio));
  const intervalHighInr = Math.round(estimatedFairTotalInr * (1 + intervalRatio));

  const differencePct = Number(
    (((request.askingPriceTotalInr - estimatedFairTotalInr) / estimatedFairTotalInr) * 100).toFixed(1)
  );

  let verdict: ValuationResponse['verdict'] = 'FAIRLY PRICED';
  if (differencePct > 4.5) verdict = 'OVERPRICED';
  else if (differencePct < -4.5) verdict = 'UNDERPRICED';

  const shapBreakdown: ShapFeatureContribution[] = [
    ...locality.valuation.shapContributions,
    {
      feature: `Property Configuration (${request.propertyType}, ${request.buildingAgeYears} yr)`,
      impactInrPerSqft: typeAdj + ageAdj,
      humanNote:
        request.buildingAgeYears <= 2
          ? 'New-build structural lifecycle advantage'
          : `Age depreciation across ${request.buildingAgeYears} years`,
    },
    {
      feature: `Transit & Elevation (${request.metroDistanceKm.toFixed(1)} km Metro, Flr ${request.floorNumber})`,
      impactInrPerSqft: metroAdj + floorAdj,
      humanNote: 'Accessibility & vertical light/ventilation adjustment',
    },
  ];

  const waterStress = locality.water.waterStressScore;
  const actionLabel =
    differencePct <= -4.5 && waterStress < 50
      ? 'PROCEED'
      : waterStress >= 55 && differencePct > 4.5
        ? 'DEFER / RENEGOTIATE'
        : waterStress >= 55
          ? 'PROCEED WITH DUE DILIGENCE'
          : differencePct > 4.5
            ? 'NEGOTIATE FAIR VALUE'
            : 'PROCEED';

  const engineVerdict = {
    actionLabel,
    headline: `${actionLabel} — ${locality.name} (${request.areaSqft} sq.ft ${request.propertyType})`,
    summary: `Asking stands ${differencePct >= 0 ? '+' : ''}${differencePct}% vs simulated fair estimate with locality water stress at ${waterStress}/100.`,
    homebuyerNote: `Anchor closing target near ${formatInrCompact(estimatedFairTotalInr)} after checking society water supply and carpet area.`,
    investorNote: `Simulated P80 range spans ${formatInrCompact(intervalLowInr)} to ${formatInrCompact(intervalHighInr)}.`,
    topReasons: [
      `Price status reads ${verdict.toLowerCase()} (${differencePct >= 0 ? '+' : ''}${differencePct}% vs fair estimate).`,
      `Locality water stress index sits at ${waterStress}/100 (${locality.water.cgwbCategory}).`,
      `Nearest Metro benchmark set at ${request.metroDistanceKm.toFixed(1)} km.`,
    ],
  };

  return {
    dataStatus: 'SIMULATED_MODEL',
    localityName: locality.name,
    askingPriceTotalInr: request.askingPriceTotalInr,
    askingPerSqft,
    estimatedFairTotalInr,
    estimatedFairPerSqft,
    intervalLowInr,
    intervalHighInr,
    differencePct,
    verdict,
    confidenceLabel: `80% Demo Prediction Interval (+/- ${locality.valuation.predictionIntervalPct}%)`,
    caveats: [
      locality.valuation.caveat,
      'This estimate is a client-side demo simulation, not a live /v1/valuation FastAPI prediction.',
      'Does not yet incorporate builder MahaRERA track record or interior fit-out quality.',
    ],
    shapBreakdown,
    baseValuePerSqft: locality.valuation.baseValuePerSqft,
    engineVerdict,
  };
}

export function formatInrCompact(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}
