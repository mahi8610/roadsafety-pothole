import type { AppConfig } from './configService';

export type HazardType = 'pothole' | 'speed_breaker' | 'rough_surface' | 'other';
export type HazardStatus =
  | 'pending'
  | 'likely'
  | 'confirmed'
  | 'possibly_repaired'
  | 'repaired'
  | 'rejected';

export interface ReportRecord {
  anonId: string;
  lat: number;
  lon: number;
  accuracyM: number;
  speedKmh: number;
  magnitude: number;
  hazardType: HazardType;
  detectedAt: string;
}

export interface PassRecord {
  anonId: string;
  speedKmh: number;
  detected: boolean;
  passedAt: string;
}

export const SCORING_WEIGHTS = {
  confidence: {
    reporters: 0.4,
    spatialConsistency: 0.2,
    magnitudeConsistency: 0.15,
    recency: 0.15,
    repeatsOverTime: 0.1,
  },
  hazardTypeSeverityWeight: {
    pothole: 1.0,
    rough_surface: 0.75,
    speed_breaker: 0.55,
    other: 0.5,
  } satisfies Record<HazardType, number>,
} as const;

/** Haversine distance in meters between two WGS84 coordinates. */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Weighted centroid using inverse-variance weights (1 / accuracy^2). */
export function computeWeightedLocation(
  reports: readonly Pick<ReportRecord, 'lat' | 'lon' | 'accuracyM'>[]
): { lat: number; lon: number } {
  if (reports.length === 0) {
    throw new Error('Cannot compute weighted location for empty report list');
  }

  let weightSum = 0;
  let latSum = 0;
  let lonSum = 0;

  for (const r of reports) {
    const acc = Math.max(r.accuracyM, 1);
    const w = 1 / (acc * acc);
    weightSum += w;
    latSum += r.lat * w;
    lonSum += r.lon * w;
  }

  return {
    lat: latSum / weightSum,
    lon: lonSum / weightSum,
  };
}

/**
 * Counts effective reporter instances using the repeat-gap rule:
 * a repeat from the same anonId only counts as another instance if
 * >= repeat_gap_minutes after their previous counted report.
 */
export function countReporterInstances(
  reports: readonly Pick<ReportRecord, 'anonId' | 'detectedAt'>[],
  repeatGapMinutes: number
): { reporterInstances: number; uniqueAnonCount: number; repeatInstances: number } {
  const byUser = new Map<string, number[]>();
  for (const r of reports) {
    const ts = Date.parse(r.detectedAt);
    const list = byUser.get(r.anonId) ?? [];
    list.push(ts);
    byUser.set(r.anonId, list);
  }

  const gapMs = repeatGapMinutes * 60_000;
  let reporterInstances = 0;

  for (const timestamps of byUser.values()) {
    timestamps.sort((a, b) => a - b);
    let lastCounted = -Infinity;
    for (const ts of timestamps) {
      if (ts - lastCounted >= gapMs) {
        reporterInstances += 1;
        lastCounted = ts;
      }
    }
  }

  const uniqueAnonCount = byUser.size;
  return {
    reporterInstances,
    uniqueAnonCount,
    repeatInstances: Math.max(0, reporterInstances - uniqueAnonCount),
  };
}

/**
 * Determines hazard status from reporter counts.
 * Enforces the safety rule: a single user (uniqueAnonCount < 2) can NEVER confirm a hazard alone.
 */
export function determineStatusFromReports(
  reporterInstances: number,
  uniqueAnonCount: number,
  config: Pick<AppConfig, 'likely_reporters' | 'confirmed_reporters'>
): HazardStatus {
  if (reporterInstances >= config.confirmed_reporters && uniqueAnonCount >= 2) {
    return 'confirmed';
  }
  if (reporterInstances >= config.likely_reporters) {
    return 'likely';
  }
  return 'pending';
}

/** Computes confidence score in [0, 1] from 5 documented signals. */
export function computeConfidence(
  reports: readonly ReportRecord[],
  reporterInstances: number,
  repeatInstances: number,
  nowMs = Date.now()
): number {
  if (reports.length === 0) return 0;

  // 1. Diminishing returns on independent reporter instances.
  const reporterScore = Math.min(1, 1 - Math.exp(-0.7 * Math.max(0, reporterInstances - 1)));

  // 2. Spatial consistency (lower spread from centroid = higher score).
  const centroid = computeWeightedLocation(reports);
  const distances = reports.map((r) =>
    haversineMeters(centroid.lat, centroid.lon, r.lat, r.lon)
  );
  const meanDist = distances.reduce((a, b) => a + b, 0) / distances.length;
  const spatialScore = 1 / (1 + meanDist / 10);

  // 3. Magnitude consistency (1 / (1 + CV)).
  const mags = reports.map((r) => r.magnitude);
  const magMean = mags.reduce((a, b) => a + b, 0) / mags.length;
  const magVar =
    mags.reduce((acc, m) => acc + (m - magMean) ** 2, 0) / mags.length;
  const cv = magMean > 0 ? Math.sqrt(magVar) / magMean : 1;
  const magnitudeScore = 1 / (1 + cv);

  // 4. Recency (21-day half-life decay).
  const latestMs = Math.max(...reports.map((r) => Date.parse(r.detectedAt)));
  const ageDays = Math.max(0, (nowMs - latestMs) / 86_400_000);
  const recencyScore = Math.exp(-ageDays / 21);

  // 5. Repeats over time.
  const repeatScore = Math.min(1, repeatInstances / 3);

  const w = SCORING_WEIGHTS.confidence;
  const raw =
    w.reporters * reporterScore +
    w.spatialConsistency * spatialScore +
    w.magnitudeConsistency * magnitudeScore +
    w.recency * recencyScore +
    w.repeatsOverTime * repeatScore;

  return Number(Math.max(0, Math.min(1, raw)).toFixed(4));
}

/** Computes severity score in [0, 1] from speed-normalised magnitude, count, and hazard type. */
export function computeSeverity(
  reports: readonly ReportRecord[],
  repeatInstances: number,
  hazardType: HazardType
): number {
  if (reports.length === 0) return 0;

  const normalised = reports.map((r) => {
    const baseline = 0.35 + 0.005 * Math.max(0, r.speedKmh);
    return r.magnitude / baseline;
  });

  const avgNorm = normalised.reduce((a, b) => a + b, 0) / normalised.length;
  const maxNorm = Math.max(...normalised);

  // Typical bump ratio is ~1.2x to 4.0x above baseline threshold.
  const magFactor = Math.min(1, ((avgNorm * 0.6 + maxNorm * 0.4) - 0.8) / 3.0);
  const countFactor = Math.min(1, Math.log10(reports.length + 1) / Math.log10(11));
  const repeatFactor = Math.min(1, repeatInstances / 4);
  const typeWeight = SCORING_WEIGHTS.hazardTypeSeverityWeight[hazardType];

  const raw =
    (0.6 * Math.max(0, magFactor) + 0.25 * countFactor + 0.15 * repeatFactor) *
    typeWeight;

  return Number(Math.max(0, Math.min(1, raw)).toFixed(4));
}

/**
 * Checks whether a confirmed hazard should transition to `possibly_repaired`
 * based on distinct non-detection passes after its last detection.
 */
export function evaluatePossiblyRepaired(
  currentStatus: HazardStatus,
  currentConfidence: number,
  lastDetectedAt: string | null,
  passes: readonly PassRecord[],
  config: Pick<AppConfig, 'repaired_passes' | 'min_speed_kmh'>
): { status: HazardStatus; confidence: number; changed: boolean } {
  if (currentStatus !== 'confirmed') {
    return { status: currentStatus, confidence: currentConfidence, changed: false };
  }

  const lastDetMs = lastDetectedAt ? Date.parse(lastDetectedAt) : 0;
  const eligibleNonDetections = passes.filter(
    (p) =>
      !p.detected &&
      p.speedKmh >= config.min_speed_kmh &&
      Date.parse(p.passedAt) > lastDetMs
  );

  // Count distinct vehicles (anonId) that passed without detecting the hazard.
  const distinctVehicles = new Set(eligibleNonDetections.map((p) => p.anonId));

  if (distinctVehicles.size >= config.repaired_passes) {
    return {
      status: 'possibly_repaired',
      confidence: Number((currentConfidence * 0.5).toFixed(4)),
      changed: true,
    };
  }

  return { status: currentStatus, confidence: currentConfidence, changed: false };
}
