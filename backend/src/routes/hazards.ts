import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase';
import { requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';

const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  radius_m: z.coerce.number().positive().max(50000).default(2000),
  status: z.string().optional(),
});

const bboxQuerySchema = z.object({
  minLon: z.coerce.number().min(-180).max(180),
  minLat: z.coerce.number().min(-90).max(90),
  maxLon: z.coerce.number().min(-180).max(180),
  maxLat: z.coerce.number().min(-90).max(90),
  status: z.string().optional(),
});

const idParamSchema = z.object({
  id: z.string().uuid(),
});

const statusUpdateSchema = z.object({
  status: z.enum(['rejected', 'repaired', 'confirmed']),
  note: z.string().max(500).optional(),
});

function parseStatusList(status?: string): string[] | null {
  if (!status) return null;
  const parts = status
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : null;
}

export const hazardsRouter = Router();

hazardsRouter.get(
  '/api/hazards/nearby',
  requireAuth,
  validate({ query: nearbyQuerySchema }),
  async (req, res, next) => {
    try {
      const { lat, lon, radius_m, status } = req.query as unknown as z.infer<
        typeof nearbyQuerySchema
      >;
      const { data, error } = await supabaseAdmin.rpc('hazards_nearby', {
        lon,
        lat,
        radius_m,
        statuses: parseStatusList(status),
      });
      if (error) throw error;
      res.json({ hazards: data ?? [] });
    } catch (err) {
      next(err);
    }
  }
);

hazardsRouter.get(
  '/api/hazards/bbox',
  requireAuth,
  validate({ query: bboxQuerySchema }),
  async (req, res, next) => {
    try {
      const { minLon, minLat, maxLon, maxLat, status } = req.query as unknown as z.infer<
        typeof bboxQuerySchema
      >;
      const { data, error } = await supabaseAdmin.rpc('hazards_in_bbox', {
        min_lon: minLon,
        min_lat: minLat,
        max_lon: maxLon,
        max_lat: maxLat,
        statuses: parseStatusList(status),
      });
      if (error) throw error;
      res.json({ hazards: data ?? [] });
    } catch (err) {
      next(err);
    }
  }
);

hazardsRouter.get(
  '/api/hazards/:id',
  requireAuth,
  requireRole('authority', 'admin'),
  validate({ params: idParamSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { data: hazard, error } = await supabaseAdmin
        .from('hazards')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!hazard) {
        next(new AppError(404, 'HAZARD_NOT_FOUND', 'Hazard not found'));
        return;
      }

      // Return anonymised reports (anon_id only, never user_id or journey_id).
      const { data: reports, error: rErr } = await supabaseAdmin
        .from('hazard_reports')
        .select(
          'id, anon_id, accuracy_m, speed_kmh, magnitude, duration_ms, hazard_type, vehicle_type, detected_at'
        )
        .eq('hazard_id', id)
        .order('detected_at', { ascending: false });
      if (rErr) throw rErr;

      res.json({ hazard, reports: reports ?? [] });
    } catch (err) {
      next(err);
    }
  }
);

hazardsRouter.patch(
  '/api/hazards/:id/status',
  requireAuth,
  requireRole('authority', 'admin'),
  validate({ params: idParamSchema, body: statusUpdateSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { status, note } = req.body as z.infer<typeof statusUpdateSchema>;

      const { data: updated, error } = await supabaseAdmin
        .from('hazards')
        .update({ status })
        .eq('id', id)
        .select('*')
        .maybeSingle();

      if (error) throw error;
      if (!updated) {
        next(new AppError(404, 'HAZARD_NOT_FOUND', 'Hazard not found'));
        return;
      }

      if (note) {
        await supabaseAdmin.from('maintenance_records').insert({
          hazard_id: id,
          status: status === 'repaired' ? 'repaired' : 'reported',
          notes: `[status->${status}] ${note}`,
        });
      }

      res.json({ hazard: updated });
    } catch (err) {
      next(err);
    }
  }
);
