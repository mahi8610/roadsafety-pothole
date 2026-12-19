import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { processReportBatch } from '../services/hazardEngine';

const eventSchema = z.object({
  clientEventId: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  accuracyM: z.number().positive(),
  speedKmh: z.number().min(0),
  magnitude: z.number().positive(),
  durationMs: z.number().int().nonnegative(),
  hazardType: z.enum(['pothole', 'speed_breaker', 'rough_surface', 'other']),
  vehicleType: z.enum(['car', 'two_wheeler']),
  detectedAt: z.string().datetime(),
  journeyId: z.string().uuid().optional(),
});

const batchSchema = z.object({
  events: z.array(eventSchema).min(1).max(200),
});

export const reportsRouter = Router();

reportsRouter.post(
  '/api/reports/manual',
  validate({ body: eventSchema }),
  async (req, res, next) => {
    try {
      const anonId = randomUUID();
      const results = await processReportBatch(anonId, [req.body]);
      res.status(201).json({ result: results[0] });
    } catch (err) {
      next(err);
    }
  }
);

reportsRouter.post(
  '/api/reports/batch',
  requireAuth,
  validate({ body: batchSchema }),
  async (req, res, next) => {
    try {
      const results = await processReportBatch(req.user!.anonId, req.body.events);
      res.status(200).json({ results });
    } catch (err) {
      next(err);
    }
  }
);
