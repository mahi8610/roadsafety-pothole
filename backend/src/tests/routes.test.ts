import request from 'supertest';
import { createApp } from '../app';
import { supabaseAdmin } from '../lib/supabase';
import * as hazardEngine from '../services/hazardEngine';

jest.mock('../lib/supabase', () => ({
  supabaseAdmin: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

const mockedSupabase = supabaseAdmin as unknown as {
  auth: { getUser: jest.Mock };
  from: jest.Mock;
  rpc: jest.Mock;
};

function mockAuthUser(role: 'driver' | 'authority' | 'admin') {
  mockedSupabase.auth.getUser.mockResolvedValue({
    data: { user: { id: 'user-1' } },
    error: null,
  });
  mockedSupabase.from.mockImplementation((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: { role, anon_id: '11111111-1111-4111-8111-111111111111' },
              error: null,
            }),
          }),
        }),
      };
    }
    return {
      select: () => ({ data: [], error: null }),
    };
  });
}

describe('API routes auth, validation, and batch behaviour (Phase 3)', () => {
  const app = createApp();

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/analytics/summary');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 403 when a driver accesses authority endpoints', async () => {
    mockAuthUser('driver');

    const resSummary = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', 'Bearer valid-token');
    expect(resSummary.status).toBe(403);
    expect(resSummary.body.error.code).toBe('FORBIDDEN');

    const resMaint = await request(app)
      .get('/api/maintenance')
      .set('Authorization', 'Bearer valid-token');
    expect(resMaint.status).toBe(403);
  });

  it('allows authority to access analytics summary', async () => {
    mockAuthUser('authority');
    const res = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', 'Bearer valid-token');
    expect(res.status).toBe(200);
    expect(res.body.summary).toBeDefined();
  });

  it('rejects invalid batch payload with 400 VALIDATION_ERROR', async () => {
    mockAuthUser('driver');
    const res = await request(app)
      .post('/api/reports/batch')
      .set('Authorization', 'Bearer valid-token')
      .send({ events: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns per-item accepted/duplicate/rejected results for /api/reports/batch', async () => {
    mockAuthUser('driver');
    const spy = jest.spyOn(hazardEngine, 'processReportBatch').mockResolvedValue([
      { clientEventId: 'e1', status: 'accepted', hazardId: 'h1' },
      { clientEventId: 'e1', status: 'duplicate', hazardId: 'h1' },
    ]);

    const res = await request(app)
      .post('/api/reports/batch')
      .set('Authorization', 'Bearer valid-token')
      .send({
        events: [
          {
            clientEventId: 'e1',
            lat: 11.0168,
            lon: 76.9558,
            accuracyM: 8,
            speedKmh: 35,
            magnitude: 1.2,
            durationMs: 140,
            hazardType: 'pothole',
            vehicleType: 'car',
            detectedAt: '2026-11-30T10:00:00.000Z',
          },
          {
            clientEventId: 'e1',
            lat: 11.0168,
            lon: 76.9558,
            accuracyM: 8,
            speedKmh: 35,
            magnitude: 1.2,
            durationMs: 140,
            hazardType: 'pothole',
            vehicleType: 'car',
            detectedAt: '2026-11-30T10:00:00.000Z',
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.results).toHaveLength(2);
    expect(res.body.results[1].status).toBe('duplicate');
    spy.mockRestore();
  });

  it('accepts manual guest hazard reports without login and returns 201', async () => {
    const spy = jest
      .spyOn(hazardEngine, 'processReportBatch')
      .mockResolvedValue([{ clientEventId: 'm1', status: 'accepted', hazardId: 'h-new' }]);

    const res = await request(app).post('/api/reports/manual').send({
      clientEventId: 'm1',
      lat: 11.0168,
      lon: 76.9558,
      accuracyM: 10,
      speedKmh: 25,
      magnitude: 1.8,
      durationMs: 250,
      hazardType: 'pothole',
      vehicleType: 'car',
      detectedAt: '2026-12-19T10:00:00.000Z',
    });

    expect(res.status).toBe(201);
    expect(res.body.result.status).toBe('accepted');
    expect(res.body.result.hazardId).toBe('h-new');
    spy.mockRestore();
  });
});
