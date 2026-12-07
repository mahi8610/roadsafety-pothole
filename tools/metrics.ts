import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

interface GroundTruthFile {
  routeLengthKm: number;
  hazards: Array<{ name: string; lat: number; lon: number; type: string }>;
}

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}

async function main() {
  const gtPath = process.argv[2] || path.resolve(__dirname, 'ground_truth.json');
  const gt = JSON.parse(fs.readFileSync(gtPath, 'utf8')) as GroundTruthFile;

  const { data: dbHazards, error } = await admin.rpc('hazards_in_bbox', {
    min_lon: -180,
    min_lat: -90,
    max_lon: 180,
    max_lat: 90,
    statuses: null,
  });
  if (error) throw error;

  const all = (dbHazards ?? []) as Array<{
    id: string;
    lat: number;
    lon: number;
    status: string;
  }>;

  const statusCounts: Record<string, number> = {};
  for (const h of all) {
    statusCounts[h.status] = (statusCounts[h.status] ?? 0) + 1;
  }

  const confirmedOrLikely = all.filter(
    (h) => h.status === 'confirmed' || h.status === 'likely'
  );

  // Match each ground-truth hazard to nearest confirmed/likely hazard within 25 m.
  const matchedDbIds = new Set<string>();
  const locationErrorsM: number[] = [];
  let tp = 0;

  for (const g of gt.hazards) {
    let bestId: string | null = null;
    let bestDist = Infinity;
    for (const h of confirmedOrLikely) {
      if (matchedDbIds.has(h.id)) continue;
      const d = haversineM(g.lat, g.lon, Number(h.lat), Number(h.lon));
      if (d <= 25 && d < bestDist) {
        bestDist = d;
        bestId = h.id;
      }
    }
    if (bestId) {
      matchedDbIds.add(bestId);
      locationErrorsM.push(bestDist);
      tp += 1;
    }
  }

  const fp = confirmedOrLikely.length - tp;
  const fn = gt.hazards.length - tp;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  locationErrorsM.sort((a, b) => a - b);
  const medianErr = percentile(locationErrorsM, 0.5);
  const p90Err = percentile(locationErrorsM, 0.9);
  const fpPerKm = gt.routeLengthKm > 0 ? fp / gt.routeLengthKm : fp;
  const fpPer5Km = fpPerKm * 5;

  console.log('\n=== RoadSafe Evaluation Metrics ===');
  console.log('Hazards by status:', statusCounts);
  console.log(`TP: ${tp} | FP: ${fp} | FN: ${fn}`);
  console.log(`Precision: ${(precision * 100).toFixed(1)}% (target >= 85%) -> ${precision >= 0.85 ? 'PASS' : 'FAIL'}`);
  console.log(`Recall:    ${(recall * 100).toFixed(1)}% (target >= 80%) -> ${recall >= 0.80 ? 'PASS' : 'FAIL'}`);
  console.log(`F1 Score:  ${(f1 * 100).toFixed(1)}%`);
  console.log(`Median Location Error: ${medianErr.toFixed(1)} m (target < 15 m) -> ${locationErrorsM.length > 0 && medianErr < 15 ? 'PASS' : 'FAIL'}`);
  console.log(`90th Pct Location Error: ${p90Err.toFixed(1)} m`);
  console.log(`False Positives / 5 km: ${fpPer5Km.toFixed(2)} (target < 1.0) -> ${fpPer5Km < 1.0 ? 'PASS' : 'FAIL'}\n`);
}

main().catch((err) => {
  console.error('Metrics error:', err);
  process.exit(1);
});
