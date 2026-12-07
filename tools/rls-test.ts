import assert from 'node:assert/strict';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Load tools/.env first, falling back to backend/.env for convenience.
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    'Missing SUPABASE_URL, SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY in tools/.env or backend/.env'
  );
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

interface TestUser {
  id: string;
  email: string;
  password: string;
  anonId: string;
  client: SupabaseClient;
}

async function createAndSignInUser(
  label: string,
  role: 'driver' | 'authority'
): Promise<TestUser> {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `rls-${label}-${unique}@roadsafe.test`;
  const password = `TestPass!${unique}`;

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createErr || !created.user) {
    throw new Error(`Failed creating ${label}: ${createErr?.message}`);
  }

  const userId = created.user.id;

  if (role !== 'driver') {
    const { error: roleErr } = await admin
      .from('profiles')
      .update({ role })
      .eq('id', userId);
    if (roleErr) {
      throw new Error(`Failed setting role for ${label}: ${roleErr.message}`);
    }
  }

  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select('anon_id')
    .eq('id', userId)
    .single();
  if (profErr || !profile) {
    throw new Error(`Failed reading profile for ${label}: ${profErr?.message}`);
  }

  const client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { error: signInErr } = await client.auth.signInWithPassword({ email, password });
  if (signInErr) {
    throw new Error(`Failed signing in ${label}: ${signInErr.message}`);
  }

  return { id: userId, email, password, anonId: profile.anon_id as string, client };
}

async function main() {
  const createdUserIds: string[] = [];
  let createdHazardId: string | null = null;

  try {
    console.log('1. Creating test users (driverA, driverB, authority)...');
    const driverA = await createAndSignInUser('driver-a', 'driver');
    createdUserIds.push(driverA.id);

    const driverB = await createAndSignInUser('driver-b', 'driver');
    createdUserIds.push(driverB.id);

    const authority = await createAndSignInUser('authority', 'authority');
    createdUserIds.push(authority.id);

    // Seed a journey and report for Driver A, plus a hazard via admin.
    const { data: journeyA, error: jErr } = await driverA.client
      .from('journeys')
      .insert({ user_id: driverA.id, vehicle_type: 'car' })
      .select('id')
      .single();
    assert.ifError(jErr);
    assert.ok(journeyA, 'Driver A should be able to insert their own journey');

    const { error: rErr } = await driverA.client.from('hazard_reports').insert({
      client_event_id: `rls-test-${Date.now()}`,
      anon_id: driverA.anonId,
      journey_id: journeyA.id,
      location: 'POINT(76.9558 11.0168)',
      accuracy_m: 8,
      speed_kmh: 35,
      magnitude: 14.5,
      duration_ms: 180,
      hazard_type: 'pothole',
      vehicle_type: 'car',
      detected_at: new Date().toISOString(),
    });
    assert.ifError(rErr);

    const { data: hazard, error: hErr } = await admin
      .from('hazards')
      .insert({
        location: 'POINT(76.9558 11.0168)',
        hazard_type: 'pothole',
        status: 'pending',
      })
      .select('id')
      .single();
    assert.ifError(hErr);
    assert.ok(hazard);
    createdHazardId = hazard.id;

    // Assertion 1: Driver B cannot read Driver A's journeys or reports.
    const { data: bJourneys, error: bjErr } = await driverB.client
      .from('journeys')
      .select('id')
      .eq('id', journeyA.id);
    assert.ifError(bjErr);
    assert.equal(bJourneys?.length ?? 0, 0, 'Driver B must NOT see Driver A journeys');

    const { data: bReports, error: brErr } = await driverB.client
      .from('hazard_reports')
      .select('id')
      .eq('anon_id', driverA.anonId);
    assert.ifError(brErr);
    assert.equal(bReports?.length ?? 0, 0, 'Driver B must NOT see Driver A reports');
    console.log('PASS: Driver B cannot read Driver A journeys or reports');

    // Assertion 2: Authority cannot read any journey.
    const { data: authJourneys, error: ajErr } = await authority.client
      .from('journeys')
      .select('id');
    assert.ifError(ajErr);
    assert.equal(authJourneys?.length ?? 0, 0, 'Authority must NOT see any journeys');
    console.log('PASS: Authority cannot read any journey');

    // Assertion 3: A driver cannot update a hazard.
    const { data: updatedByDriver, error: updErr } = await driverA.client
      .from('hazards')
      .update({ status: 'confirmed' })
      .eq('id', createdHazardId)
      .select('id');
    assert.ifError(updErr);
    assert.equal(
      updatedByDriver?.length ?? 0,
      0,
      'Driver must NOT be able to update a hazard'
    );
    console.log('PASS: Driver cannot update a hazard');

    // Assertion 4: An authority can read all hazards.
    const { data: authHazards, error: ahErr } = await authority.client
      .from('hazards')
      .select('id')
      .eq('id', createdHazardId);
    assert.ifError(ahErr);
    assert.equal(authHazards?.length, 1, 'Authority must be able to read hazards');
    console.log('PASS: Authority can read all hazards');

    console.log('\nAll 4 RLS assertions PASSED.');
  } finally {
    if (createdHazardId) {
      await admin.from('hazards').delete().eq('id', createdHazardId);
    }
    for (const userId of createdUserIds) {
      await admin.auth.admin.deleteUser(userId);
    }
  }
}

main().catch((err) => {
  console.error('RLS test failed:', err);
  process.exit(1);
});
