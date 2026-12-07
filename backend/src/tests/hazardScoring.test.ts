import { DEFAULT_APP_CONFIG } from '../services/configService';
import {
  computeConfidence,
  computeSeverity,
  computeWeightedLocation,
  countReporterInstances,
  determineStatusFromReports,
  evaluatePossiblyRepaired,
  haversineMeters,
  type PassRecord,
  type ReportRecord,
} from '../services/hazardScoring';

function makeReport(overrides: Partial<ReportRecord> = {}): ReportRecord {
  return {
    anonId: 'anon-1',
    lat: 11.0168,
    lon: 76.9558,
    accuracyM: 10,
    speedKmh: 35,
    magnitude: 1.1,
    hazardType: 'pothole',
    detectedAt: '2026-11-30T10:00:00.000Z',
    ...overrides,
  };
}

describe('hazardScoring pure logic (Phase 3)', () => {
  it('computes distance within and outside 15 m cluster radius', () => {
    const baseLat = 11.0168;
    const baseLon = 76.9558;
    // ~11 m north
    const nearDist = haversineMeters(baseLat, baseLon, baseLat + 0.0001, baseLon);
    // ~22 m north
    const farDist = haversineMeters(baseLat, baseLon, baseLat + 0.0002, baseLon);

    expect(nearDist).toBeLessThan(DEFAULT_APP_CONFIG.cluster_radius_m);
    expect(farDist).toBeGreaterThan(DEFAULT_APP_CONFIG.cluster_radius_m);
  });

  it('weights location toward the more accurate report (1 / accuracy^2)', () => {
    const accurate = makeReport({ lat: 11.0170, lon: 76.9560, accuracyM: 3 });
    const noisy = makeReport({ lat: 11.0180, lon: 76.9570, accuracyM: 20 });

    const loc = computeWeightedLocation([accurate, noisy]);
    // Weight(3m) = 1/9 = 0.111; Weight(20m) = 1/400 = 0.0025 -> ~98% toward accurate
    expect(Math.abs(loc.lat - accurate.lat)).toBeLessThan(Math.abs(loc.lat - noisy.lat));
    expect(loc.lat).toBeCloseTo(11.01702, 4);
  });

  it('transitions pending -> likely -> confirmed with 1, 2, 3 distinct reporters', () => {
    expect(determineStatusFromReports(1, 1, DEFAULT_APP_CONFIG)).toBe('pending');
    expect(determineStatusFromReports(2, 2, DEFAULT_APP_CONFIG)).toBe('likely');
    expect(determineStatusFromReports(3, 3, DEFAULT_APP_CONFIG)).toBe('confirmed');
  });

  it('never allows a single user to confirm a hazard alone even with 5 reports', () => {
    const reports = [
      makeReport({ anonId: 'solo', detectedAt: '2026-11-30T08:00:00.000Z' }),
      makeReport({ anonId: 'solo', detectedAt: '2026-11-30T10:00:00.000Z' }),
      makeReport({ anonId: 'solo', detectedAt: '2026-11-30T12:00:00.000Z' }),
      makeReport({ anonId: 'solo', detectedAt: '2026-11-30T14:00:00.000Z' }),
      makeReport({ anonId: 'solo', detectedAt: '2026-11-30T16:00:00.000Z' }),
    ];

    const counts = countReporterInstances(reports, DEFAULT_APP_CONFIG.repeat_gap_minutes);
    expect(counts.uniqueAnonCount).toBe(1);
    const status = determineStatusFromReports(
      counts.reporterInstances,
      counts.uniqueAnonCount,
      DEFAULT_APP_CONFIG
    );
    expect(status).not.toBe('confirmed');
  });

  it('enforces repeat-gap rule (60 min) for reporter instances', () => {
    const withinGap = [
      makeReport({ anonId: 'u1', detectedAt: '2026-11-30T10:00:00.000Z' }),
      makeReport({ anonId: 'u1', detectedAt: '2026-11-30T10:30:00.000Z' }),
    ];
    expect(countReporterInstances(withinGap, 60).reporterInstances).toBe(1);

    const beyondGap = [
      makeReport({ anonId: 'u1', detectedAt: '2026-11-30T10:00:00.000Z' }),
      makeReport({ anonId: 'u1', detectedAt: '2026-11-30T11:05:00.000Z' }),
    ];
    expect(countReporterInstances(beyondGap, 60).reporterInstances).toBe(2);
  });

  it('marks confirmed hazard possibly_repaired after 5 distinct no-detection passes', () => {
    const lastDetectedAt = '2026-11-30T09:00:00.000Z';
    const passes: PassRecord[] = [1, 2, 3, 4, 5].map((i) => ({
      anonId: `driver-${i}`,
      speedKmh: 35,
      detected: false,
      passedAt: `2026-11-30T10:0${i}:00.000Z`,
    }));

    const res = evaluatePossiblyRepaired(
      'confirmed',
      0.8,
      lastDetectedAt,
      passes,
      DEFAULT_APP_CONFIG
    );
    expect(res.changed).toBe(true);
    expect(res.status).toBe('possibly_repaired');
    expect(res.confidence).toBeCloseTo(0.4, 4);
  });

  it('computes bounded confidence and severity scores in [0, 1]', () => {
    const reports = [
      makeReport({ anonId: 'a1', magnitude: 1.2 }),
      makeReport({ anonId: 'a2', magnitude: 1.3 }),
      makeReport({ anonId: 'a3', magnitude: 1.25 }),
    ];
    const conf = computeConfidence(reports, 3, 0, Date.parse('2026-11-30T10:05:00.000Z'));
    const sevPothole = computeSeverity(reports, 0, 'pothole');
    const sevBreaker = computeSeverity(reports, 0, 'speed_breaker');

    expect(conf).toBeGreaterThan(0.5);
    expect(conf).toBeLessThanOrEqual(1);
    expect(sevPothole).toBeGreaterThan(sevBreaker);
    expect(sevPothole).toBeLessThanOrEqual(1);
  });
});
