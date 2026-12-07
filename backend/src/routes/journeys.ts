import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';

const createJourneySchema = z.object({
  vehicleType: z.enum(['car', 'two_wheeler']),
  startedAt: z.string().datetime().optional(),
});

const updateJourneySchema = z.object({
  endedAt: z.string().datetime().optional(),
  distanceM: z.number().nonnegative().optional(),
  eventCount: z.number().int().nonnegative().optional(),
});

const idParamSchema = z.object({
  id: z.string().uuid(),
});

export const journeysRouter = Router();

journeysRouter.post(
  '/api/journeys',
  requireAuth,
  validate({ body: createJourneySchema }),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof createJourneySchema>;
      const { data, error } = await supabaseAdmin
        .from('journeys')
        .insert({
          user_id: req.user!.id,
          vehicle_type: body.vehicleType,
          started_at: body.startedAt ?? new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw error;
      res.status(201).json({ journey: data });
    } catch (err) {
      next(err);
    }
  }
);

journeysRouter.patch(
  '/api/journeys/:id',
  requireAuth,
  validate({ params: idParamSchema, body: updateJourneySchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const body = req.body as z.infer<typeof updateJourneySchema>;
      const patch: Record<string, unknown> = {};
      if (body.endedAt !== undefined) patch.ended_at = body.endedAt;
      if (body.distanceM !== undefined) patch.distance_m = body.distanceM;
      if (body.eventCount !== undefined) patch.event_count = body.eventCount;

      // Enforce owner-only update at the query level as well.
      const { data, error } = await supabaseAdmin
        .from('journeys')
        .update(patch)
        .eq('id', id)
        .eq('user_id', req.user!.id)
        .select('*')
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        next(new AppError(404, 'JOURNEY_NOT_FOUND', 'Journey not found'));
        return;
      }

      res.json({ journey: data });
    } catch (err) {
      next(err);
    }
  }
);
