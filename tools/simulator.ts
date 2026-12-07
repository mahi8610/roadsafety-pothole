import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const API_BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL, SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

type Scenario = 'crowd' | 'false' | 'repair' | 'load';

interface GroundTruthHazard {
  name: string;
  lat: number;
  lon: number;
  type: 'pothole' | 'speed_breaker' | 'rough_surface' | 'other';
}

function parseArgs(): { scenario: Scenario; drivers: number } {
  const argv = process.argv.slice(2);
  let scenario: Scenario = 'crowd';
  let drivers = 5;

  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--scenario' && argv[i + 1]) {
      const s = argv[i + 1] as Scenario;
      if (['crowd', 'false', 'repair', 'load'].includes(s)) scenario = s;
      i += 1;
    } else if (argv[i] === '--drivers' && argv[i + 1]) {
      drivers = Math.max(1, Number(argv[i + 1]) || 5);
      i += 1;
    }
  }
  return { scenario, drivers };
}

// Adds realistic 5-15 m GPS jitter in degrees (~1 deg lat = 111,320 m).
function addGpsNoise(lat: number, lon: number, maxMeters = 12): { lat: number; lon: number } {
  const distM = 5 + Math.random() * Math.max(1, maxMeters - 5);
  const angle = Math.random() * 2 * Math.PI;
  const dLat = (distM * Math.cos(angle)) / 111_320;
  const dLon = (distM * Math.sin(angle)) / (111_320 * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lon: lon + dLon };
}

async function createDriverToken(idx: number): Promise<{ id: string; token: string }> {
  const email = `sim-driver-${Date.now()}-${idx}@roadsafe.test`;
  const password = `SimPass!${Date.now()}${idx}`;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !created.user) throw error ?? new Error('Failed creating sim user');

  const client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: signed, error: signErr } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (signErr || !signed.session) throw signErr ?? new Error('Failed signing in sim user');
  return { id: created.user.id, token: signed.session.access_token };
}

async function postJson(endpoint: string, token: string, body: unknown) {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`${endpoint} failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const { scenario, drivers } = parseArgs();
  const gt = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, 'ground_truth.json'), 'utf8')
  ) as { hazards: GroundTruthHazard[] };

  const neededDrivers = scenario === 'repair' ? Math.max(5, drivers) : Math.max(3, drivers);
  const tokens: Array<{ id: string; token: string }> = [];

  try {
    console.log(`Creating ${neededDrivers} simulated driver accounts for scenario="${scenario}"...`);
    for (let i = 0; i < neededDrivers; i += 1) {
      tokens.push(await createDriverToken(i));
    }

    if (scenario === 'crowd') {
      const target = gt.hazards[0];
      console.log(`Scenario CROWD on "${target.name}" — sending 3 drivers sequentially...`);
      for (let i = 0; i < 3; i += 1) {
        const noisy = addGpsNoise(target.lat, target.lon, 10);
        const vehicleType = i % 2 === 0 ? 'car' : 'two_wheeler';
        const res = await postJson('/api/reports/batch', tokens[i].token, {
          events: [
            {
              clientEventId: `sim-crowd-${Date.now()}-${i}`,
              lat: noisy.lat,
              lon: noisy.lon,
              accuracyM: 6 + i * 2,
              speedKmh: 35 + i * 4,
              magnitude: vehicleType === 'car' ? 1.15 : 1.45,
              durationMs: 140,
              hazardType: target.type,
              vehicleType,
              detectedAt: new Date().toISOString(),
            },
          ],
        });
        console.log(`  Driver ${i + 1} (${vehicleType}) ->`, res.results[0]);
        await sleep(1200);
      }
    } else if (scenario === 'false') {
      const noisy = addGpsNoise(11.0195, 76.9712, 12);
      const res = await postJson('/api/reports/batch', tokens[0].token, {
        events: [
          {
            clientEventId: `sim-false-${Date.now()}`,
            lat: noisy.lat,
            lon: noisy.lon,
            accuracyM: 18,
            speedKmh: 28,
            magnitude: 0.72,
            durationMs: 110,
            hazardType: 'pothole',
            vehicleType: 'car',
            detectedAt: new Date().toISOString(),
          },
        ],
      });
      console.log('Scenario FALSE (single noisy detection stays pending):', res.results[0]);
    } else if (scenario === 'repair') {
      const target = gt.hazards[1];
      console.log(`Scenario REPAIR on "${target.name}" — confirming first, then 5 clean passes...`);
      let hazardId = '';
      for (let i = 0; i < 3; i += 1) {
        const noisy = addGpsNoise(target.lat, target.lon, 8);
        const res = await postJson('/api/reports/batch', tokens[i].token, {
          events: [
            {
              clientEventId: `sim-rep-det-${Date.now()}-${i}`,
              lat: noisy.lat,
              lon: noisy.lon,
              accuracyM: 7,
              speedKmh: 36,
              magnitude: 1.2,
              durationMs: 140,
              hazardType: target.type,
              vehicleType: 'car',
              detectedAt: new Date(Date.now() - 60_000).toISOString(),
            },
          ],
        });
        hazardId = res.results[0].hazardId;
      }
      console.log(`  Confirmed hazardId=${hazardId}. Sending 5 clean passes...`);
      for (let i = 0; i < 5; i += 1) {
        const res = await postJson('/api/passes/batch', tokens[i].token, {
          passes: [
            {
              clientEventId: `sim-rep-pass-${Date.now()}-${i}`,
              hazardId,
              speedKmh: 38,
              detected: false,
              passedAt: new Date().toISOString(),
            },
          ],
        });
        console.log(`  Pass ${i + 1} (detected=false) ->`, res.results[0]);
      }
    } else if (scenario === 'load') {
      console.log('Scenario LOAD — sending 240 events across Coimbatore ground-truth hazards...');
      const events = [];
      for (let i = 0; i < 240; i += 1) {
        const h = gt.hazards[i % gt.hazards.length];
        const noisy = addGpsNoise(h.lat, h.lon, 12);
        events.push({
          clientEventId: `sim-load-${Date.now()}-${i}`,
          lat: noisy.lat,
          lon: noisy.lon,
          accuracyM: 6 + (i % 10),
          speedKmh: 25 + (i % 35),
          magnitude: 1.0 + (i % 5) * 0.15,
          durationMs: 130,
          hazardType: h.type,
          vehicleType: i % 2 === 0 ? 'car' : 'two_wheeler',
          detectedAt: new Date().toISOString(),
        });
      }
      const chunk1 = await postJson('/api/reports/batch', tokens[0].token, {
        events: events.slice(0, 120),
      });
      const chunk2 = await postJson('/api/reports/batch', tokens[1].token, {
        events: events.slice(120),
      });
      console.log(
        `Sent 240 events: batch1=${chunk1.results.length}, batch2=${chunk2.results.length}`
      );
    }
  } finally {
    for (const u of tokens) {
      await admin.auth.admin.deleteUser(u.id);
    }
    console.log('Cleaned up simulated driver accounts.');
  }
}

main().catch((err) => {
  console.error('Simulator error:', err);
  process.exit(1);
});
