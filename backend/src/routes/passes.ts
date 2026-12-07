import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { processPassBatch } from '../services/hazardEngine';

const passSchema = z.object({
  clientEventId: z.string().min(1),
  hazardId: z.string().uuid(),
  speedKmh: z.number().min(0),
  detected: z.boolean(),
  passedAt: z.string().datetime(),
});

const batchSchema = z.object({
  passes: z.array(passSchema).min(1).max(200),
});

export const passesRouter = Router();

passesRouter.post(
  '/api/passes/batch',
  requireAuth,
  validate({ body: batchSchema }),
  async (req, res, next) => {
    try {
      const results = await processPassBatch(req.user!.anonId, req.body.passes);
      res.status(200).json({ results });
    } catch (err) {
      next(err);
    }
  }
);
