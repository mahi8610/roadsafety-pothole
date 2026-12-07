import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';

const trendQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

const priorityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const analyticsRouter = Router();

analyticsRouter.use('/api/analytics', requireAuth, requireRole('authority', 'admin'));

analyticsRouter.get('/api/analytics/summary', async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('hazards').select('status');
    if (error) throw error;

    const counts: Record<string, number> = {
      total: 0,
      pending: 0,
      likely: 0,
      confirmed: 0,
      possibly_repaired: 0,
      repaired: 0,
      rejected: 0,
    };

    for (const row of data ?? []) {
      const st = row.status as string;
      counts.total += 1;
      counts[st] = (counts[st] ?? 0) + 1;
    }

    res.json({ summary: counts });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get(
  '/api/analytics/trend',
  validate({ query: trendQuerySchema }),
  async (req, res, next) => {
    try {
      const { days } = req.query as unknown as z.infer<typeof trendQuerySchema>;
      const sinceIso = new Date(Date.now() - days * 86_400_000).toISOString();

      const { data, error } = await supabaseAdmin
        .from('hazard_reports')
        .select('detected_at')
        .gte('detected_at', sinceIso);
      if (error) throw error;

      const byDay = new Map<string, number>();
      for (const row of data ?? []) {
        const day = String(row.detected_at).slice(0, 10);
        byDay.set(day, (byDay.get(day) ?? 0) + 1);
      }

      const trend = Array.from(byDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count }));

      res.json({ trend });
    } catch (err) {
      next(err);
    }
  }
);

// Groups hazards into ~1 km spatial grid cells (0.01 deg ≈ 1.1 km) since no external geocoder is required.
analyticsRouter.get('/api/analytics/by-area', async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.rpc('hazards_in_bbox', {
      min_lon: -180,
      min_lat: -90,
      max_lon: 180,
      max_lat: 90,
      statuses: null,
    });
    if (error) throw error;

    const grid = new Map<string, { area: string; count: number; avgSeverity: number }>();
    for (const h of data ?? []) {
      const latCell = (Math.round(Number(h.lat) * 100) / 100).toFixed(2);
      const lonCell = (Math.round(Number(h.lon) * 100) / 100).toFixed(2);
      const key = `${latCell}, ${lonCell}`;
      const existing = grid.get(key) ?? { area: key, count: 0, avgSeverity: 0 };
      const nextCount = existing.count + 1;
      existing.avgSeverity =
        (existing.avgSeverity * existing.count + Number(h.severity)) / nextCount;
      existing.count = nextCount;
      grid.set(key, existing);
    }

    const areas = Array.from(grid.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    res.json({ areas });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/api/analytics/heatmap', async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.rpc('hazards_in_bbox', {
      min_lon: -180,
      min_lat: -90,
      max_lon: 180,
      max_lat: 90,
      statuses: ['pending', 'likely', 'confirmed', 'possibly_repaired'],
    });
    if (error) throw error;

    const points = (data ?? []).map((h: { lat: number; lon: number; severity: number }) => ({
      lat: Number(h.lat),
      lon: Number(h.lon),
      weight: Number(h.severity),
    }));

    res.json({ points });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get(
  '/api/analytics/priority',
  validate({ query: priorityQuerySchema }),
  async (req, res, next) => {
    try {
      const { limit } = req.query as unknown as z.infer<typeof priorityQuerySchema>;
      const { data, error } = await supabaseAdmin.rpc('hazards_in_bbox', {
        min_lon: -180,
        min_lat: -90,
        max_lon: 180,
        max_lat: 90,
        statuses: ['pending', 'likely', 'confirmed', 'possibly_repaired'],
      });
      if (error) throw error;

      const ranked = (data ?? [])
        .map(
          (h: {
            id: string;
            lat: number;
            lon: number;
            status: string;
            hazard_type: string;
            severity: number;
            confidence: number;
            report_count: number;
          }) => ({
            ...h,
            priorityScore: Number(
              (
                Number(h.severity) *
                Number(h.confidence) *
                Number(h.report_count)
              ).toFixed(4)
            ),
          })
        )
        .sort((a: { priorityScore: number }, b: { priorityScore: number }) =>
          b.priorityScore - a.priorityScore
        )
        .slice(0, limit);

      res.json({ hazards: ranked });
    } catch (err) {
      next(err);
    }
  }
);
