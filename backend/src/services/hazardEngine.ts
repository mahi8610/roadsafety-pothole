import { EventEmitter } from 'node:events';
import { supabaseAdmin } from '../lib/supabase';
import { getAppConfig, type AppConfig } from './configService';
import {
  computeConfidence,
  computeSeverity,
  countReporterInstances,
  determineStatusFromReports,
  evaluatePossiblyRepaired,
  type HazardStatus,
  type HazardType,
  type PassRecord,
  type ReportRecord,
} from './hazardScoring';

export interface IncomingReportEvent {
  clientEventId: string;
  lat: number;
  lon: number;
  accuracyM: number;
  speedKmh: number;
  magnitude: number;
  durationMs: number;
  hazardType: HazardType;
  vehicleType: 'car' | 'two_wheeler';
  detectedAt: string;
  journeyId?: string;
}

export interface BatchItemResult {
  clientEventId: string;
  status: 'accepted' | 'duplicate' | 'rejected';
  reason?: string;
  hazardId?: string;
}

export interface IncomingPassEvent {
  clientEventId: string;
  hazardId: string;
  speedKmh: number;
  detected: boolean;
  passedAt: string;
}

export interface HazardPromotedEvent {
  hazardId: string;
  previousStatus: HazardStatus;
  newStatus: HazardStatus;
  lat: number;
  lon: number;
  hazardType: HazardType;
  severity: number;
}

export const hazardEvents = new EventEmitter();

function validateIncomingEvent(
  ev: IncomingReportEvent,
  config: AppConfig
): string | null {
  if (ev.lat < -90 || ev.lat > 90 || ev.lon < -180 || ev.lon > 180) {
    return 'Invalid coordinates';
  }
  if (ev.accuracyM > config.max_gps_accuracy_m || ev.accuracyM <= 0) {
    return `GPS accuracy exceeds ${config.max_gps_accuracy_m} m`;
  }
  if (ev.speedKmh < config.min_speed_kmh) {
    return `Speed below ${config.min_speed_kmh} km/h`;
  }
  return null;
}

export async function processReportBatch(
  anonId: string,
  events: IncomingReportEvent[]
): Promise<BatchItemResult[]> {
  const config = await getAppConfig();
  const results: BatchItemResult[] = [];

  for (const ev of events) {
    const rejectReason = validateIncomingEvent(ev, config);
    if (rejectReason) {
      results.push({
        clientEventId: ev.clientEventId,
        status: 'rejected',
        reason: rejectReason,
      });
      continue;
    }

    // Check idempotency via client_event_id before clustering.
    const { data: existing } = await supabaseAdmin
      .from('hazard_reports')
      .select('id, hazard_id')
      .eq('client_event_id', ev.clientEventId)
      .maybeSingle();

    if (existing) {
      results.push({
        clientEventId: ev.clientEventId,
        status: 'duplicate',
        hazardId: existing.hazard_id ?? undefined,
      });
      continue;
    }

    // Find nearest non-rejected hazard of same type within cluster_radius_m.
    const { data: nearestRows, error: rpcErr } = await supabaseAdmin.rpc(
      'find_nearest_hazard',
      {
        lon: ev.lon,
        lat: ev.lat,
        htype: ev.hazardType,
        radius_m: config.cluster_radius_m,
      }
    );
    if (rpcErr) throw rpcErr;

    const nearest = Array.isArray(nearestRows) && nearestRows.length > 0 ? nearestRows[0] : null;
    let hazardId: string;
    let previousStatus: HazardStatus = 'pending';

    if (nearest) {
      hazardId = nearest.id as string;
      previousStatus = nearest.status as HazardStatus;
    } else {
      const { data: created, error: createErr } = await supabaseAdmin
        .from('hazards')
        .insert({
          location: `POINT(${ev.lon} ${ev.lat})`,
          hazard_type: ev.hazardType,
          status: 'pending',
          last_reported_at: ev.detectedAt,
          last_detected_at: ev.detectedAt,
        })
        .select('id')
        .single();
      if (createErr || !created) throw createErr;
      hazardId = created.id as string;
    }

    const { error: insertErr } = await supabaseAdmin.from('hazard_reports').insert({
      client_event_id: ev.clientEventId,
      anon_id: anonId,
      journey_id: ev.journeyId ?? null,
      hazard_id: hazardId,
      location: `POINT(${ev.lon} ${ev.lat})`,
      accuracy_m: ev.accuracyM,
      speed_kmh: ev.speedKmh,
      magnitude: ev.magnitude,
      duration_ms: ev.durationMs,
      hazard_type: ev.hazardType,
      vehicle_type: ev.vehicleType,
      detected_at: ev.detectedAt,
    });
    if (insertErr) throw insertErr;

    // Recompute weighted location in PostGIS and recalculate scores.
    await supabaseAdmin.rpc('recompute_hazard_location', { target_hazard_id: hazardId });
    await recalculateHazardMetrics(hazardId, previousStatus, ev.lat, ev.lon, config);

    results.push({
      clientEventId: ev.clientEventId,
      status: 'accepted',
      hazardId,
    });
  }

  return results;
}

async function recalculateHazardMetrics(
  hazardId: string,
  previousStatus: HazardStatus,
  fallbackLat: number,
  fallbackLon: number,
  config: AppConfig
): Promise<void> {
  const { data: hazardRow, error: hErr } = await supabaseAdmin
    .from('hazards')
    .select('id, hazard_type, status')
    .eq('id', hazardId)
    .single();
  if (hErr || !hazardRow) throw hErr;

  const { data: reportRows, error: rErr } = await supabaseAdmin
    .from('hazard_reports')
    .select('anon_id, accuracy_m, speed_kmh, magnitude, hazard_type, detected_at')
    .eq('hazard_id', hazardId);
  if (rErr || !reportRows) throw rErr;

  const reports: ReportRecord[] = reportRows.map((r) => ({
    anonId: r.anon_id as string,
    lat: fallbackLat,
    lon: fallbackLon,
    accuracyM: Number(r.accuracy_m),
    speedKmh: Number(r.speed_kmh),
    magnitude: Number(r.magnitude),
    hazardType: r.hazard_type as HazardType,
    detectedAt: r.detected_at as string,
  }));

  const { reporterInstances, uniqueAnonCount, repeatInstances } = countReporterInstances(
    reports,
    config.repeat_gap_minutes
  );

  // Preserve manual authority overrides ('repaired', 'rejected'), otherwise recompute
  // (including restoring 'possibly_repaired' back to 'confirmed' when newly detected).
  let nextStatus: HazardStatus = hazardRow.status as HazardStatus;
  if (nextStatus !== 'repaired' && nextStatus !== 'rejected') {
    nextStatus = determineStatusFromReports(reporterInstances, uniqueAnonCount, config);
  }

  const confidence = computeConfidence(reports, reporterInstances, repeatInstances);
  const severity = computeSeverity(
    reports,
    repeatInstances,
    hazardRow.hazard_type as HazardType
  );
  const latestDetected = reports.reduce(
    (max, r) => (r.detectedAt > max ? r.detectedAt : max),
    reports[0]?.detectedAt ?? new Date().toISOString()
  );

  const { error: updErr } = await supabaseAdmin
    .from('hazards')
    .update({
      status: nextStatus,
      confidence,
      severity,
      report_count: reports.length,
      distinct_reporters: uniqueAnonCount,
      last_reported_at: latestDetected,
      last_detected_at: latestDetected,
    })
    .eq('id', hazardId);
  if (updErr) throw updErr;

  if (
    previousStatus !== nextStatus &&
    (nextStatus === 'likely' || nextStatus === 'confirmed')
  ) {
    const promoted: HazardPromotedEvent = {
      hazardId,
      previousStatus,
      newStatus: nextStatus,
      lat: fallbackLat,
      lon: fallbackLon,
      hazardType: hazardRow.hazard_type as HazardType,
      severity,
    };
    hazardEvents.emit('hazard:promoted', promoted);
  }
}

export async function processPassBatch(
  anonId: string,
  passes: IncomingPassEvent[]
): Promise<BatchItemResult[]> {
  const config = await getAppConfig();
  const results: BatchItemResult[] = [];
  const touchedHazards = new Set<string>();

  for (const p of passes) {
    const { data: existing } = await supabaseAdmin
      .from('hazard_passes')
      .select('id, hazard_id')
      .eq('client_event_id', p.clientEventId)
      .maybeSingle();

    if (existing) {
      results.push({
        clientEventId: p.clientEventId,
        status: 'duplicate',
        hazardId: existing.hazard_id as string,
      });
      continue;
    }

    const { error: insErr } = await supabaseAdmin.from('hazard_passes').insert({
      client_event_id: p.clientEventId,
      hazard_id: p.hazardId,
      anon_id: anonId,
      speed_kmh: p.speedKmh,
      detected: p.detected,
      passed_at: p.passedAt,
    });
    if (insErr) {
      results.push({
        clientEventId: p.clientEventId,
        status: 'rejected',
        reason: insErr.message,
      });
      continue;
    }

    touchedHazards.add(p.hazardId);
    results.push({
      clientEventId: p.clientEventId,
      status: 'accepted',
      hazardId: p.hazardId,
    });
  }

  for (const hazardId of touchedHazards) {
    const { data: hazard } = await supabaseAdmin
      .from('hazards')
      .select('status, confidence, last_detected_at')
      .eq('id', hazardId)
      .single();
    if (!hazard) continue;

    const { data: passRows } = await supabaseAdmin
      .from('hazard_passes')
      .select('anon_id, speed_kmh, detected, passed_at')
      .eq('hazard_id', hazardId);
    if (!passRows) continue;

    const passRecords: PassRecord[] = passRows.map((row) => ({
      anonId: row.anon_id as string,
      speedKmh: Number(row.speed_kmh),
      detected: Boolean(row.detected),
      passedAt: row.passed_at as string,
    }));

    const evalRes = evaluatePossiblyRepaired(
      hazard.status as HazardStatus,
      Number(hazard.confidence),
      (hazard.last_detected_at as string | null) ?? null,
      passRecords,
      config
    );

    if (evalRes.changed) {
      await supabaseAdmin
        .from('hazards')
        .update({
          status: evalRes.status,
          confidence: evalRes.confidence,
        })
        .eq('id', hazardId);
    }
  }

  return results;
}
