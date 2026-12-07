import request from 'supertest';
import { createApp } from '../app';
import { supabaseAdmin } from '../lib/supabase';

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

describe('Analytics API contract (Phase 5)', () => {
  const app = createApp();

  beforeEach(() => {
    mockedSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'auth-user' } },
      error: null,
    });
    mockedSupabase.from.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { role: 'authority', anon_id: '22222222-2222-4222-8222-222222222222' },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'hazards') {
        return {
          select: async () => ({
            data: [{ status: 'confirmed' }, { status: 'pending' }],
            error: null,
          }),
        };
      }
      if (table === 'hazard_reports') {
        return {
          select: () => ({
            gte: async () => ({
              data: [{ detected_at: '2026-11-30T10:00:00.000Z' }],
              error: null,
            }),
          }),
        };
      }
      return { select: async () => ({ data: [], error: null }) };
    });

    mockedSupabase.rpc.mockResolvedValue({
      data: [
        {
          id: 'h1',
          lat: 11.0168,
          lon: 76.9558,
          status: 'confirmed',
          hazard_type: 'pothole',
          severity: 0.85,
          confidence: 0.9,
          report_count: 4,
        },
      ],
      error: null,
    });
  });

  it('returns expected shapes for all 5 analytics endpoints', async () => {
    const authHeader = 'Bearer test-token';

    const summary = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', authHeader);
    expect(summary.status).toBe(200);
    expect(summary.body.summary).toMatchObject({ total: 2, confirmed: 1, pending: 1 });

    const trend = await request(app)
      .get('/api/analytics/trend?days=30')
      .set('Authorization', authHeader);
    expect(trend.status).toBe(200);
    expect(Array.isArray(trend.body.trend)).toBe(true);

    const byArea = await request(app)
      .get('/api/analytics/by-area')
      .set('Authorization', authHeader);
    expect(byArea.status).toBe(200);
    expect(Array.isArray(byArea.body.areas)).toBe(true);

    const heatmap = await request(app)
      .get('/api/analytics/heatmap')
      .set('Authorization', authHeader);
    expect(heatmap.status).toBe(200);
    expect(heatmap.body.points[0]).toMatchObject({ lat: 11.0168, lon: 76.9558, weight: 0.85 });

    const priority = await request(app)
      .get('/api/analytics/priority?limit=20')
      .set('Authorization', authHeader);
    expect(priority.status).toBe(200);
    expect(priority.body.hazards[0].priorityScore).toBeGreaterThan(0);
  });
});
