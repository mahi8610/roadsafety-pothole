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

async function main() {
  const gt = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, 'ground_truth.json'), 'utf8')
  ) as {
    hazards: Array<{ name: string; lat: number; lon: number; type: string }>;
  };

  const statuses = ['confirmed', 'confirmed', 'likely', 'pending', 'possibly_repaired', 'repaired'];

  for (let i = 0; i < gt.hazards.length; i += 1) {
    const h = gt.hazards[i];
    const status = statuses[i % statuses.length];
    const { error } = await admin.from('hazards').insert({
      location: `POINT(${h.lon} ${h.lat})`,
      hazard_type: h.type,
      status,
      confidence: status === 'confirmed' ? 0.88 : status === 'likely' ? 0.65 : 0.35,
      severity: h.type === 'pothole' ? 0.82 : 0.55,
      report_count: status === 'confirmed' ? 4 : status === 'likely' ? 2 : 1,
      distinct_reporters: status === 'confirmed' ? 3 : status === 'likely' ? 2 : 1,
      last_reported_at: new Date().toISOString(),
      last_detected_at: new Date().toISOString(),
    });
    if (error) throw error;
    console.log(`Seeded [${status}] ${h.name}`);
  }
  console.log('Demo seed complete.');
}

main().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
