import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase';
import { requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';

const createSchema = z.object({
  hazardId: z.string().uuid(),
  assignedTo: z.string().max(120).optional(),
  status: z
    .enum(['reported', 'assigned', 'in_progress', 'repaired', 'verified'])
    .default('assigned'),
  dueDate: z.string().optional(),
  notes: z.string().max(1000).optional(),
});

const updateSchema = z.object({
  assignedTo: z.string().max(120).optional(),
  status: z.enum(['reported', 'assigned', 'in_progress', 'repaired', 'verified']).optional(),
  dueDate: z.string().nullable().optional(),
  notes: z.string().max(1000).optional(),
});

const idParamSchema = z.object({
  id: z.string().uuid(),
});

export const maintenanceRouter = Router();

maintenanceRouter.get(
  '/api/maintenance',
  requireAuth,
  requireRole('authority', 'admin'),
  async (_req, res, next) => {
    try {
      const { data, error } = await supabaseAdmin
        .from('maintenance_records')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      res.json({ records: data ?? [] });
    } catch (err) {
      next(err);
    }
  }
);

maintenanceRouter.post(
  '/api/maintenance',
  requireAuth,
  requireRole('authority', 'admin'),
  validate({ body: createSchema }),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof createSchema>;
      const { data, error } = await supabaseAdmin
        .from('maintenance_records')
        .insert({
          hazard_id: body.hazardId,
          assigned_to: body.assignedTo ?? null,
          status: body.status,
          due_date: body.dueDate ?? null,
          notes: body.notes ?? null,
        })
        .select('*')
        .single();
      if (error) throw error;
      res.status(201).json({ record: data });
    } catch (err) {
      next(err);
    }
  }
);

maintenanceRouter.patch(
  '/api/maintenance/:id',
  requireAuth,
  requireRole('authority', 'admin'),
  validate({ params: idParamSchema, body: updateSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const body = req.body as z.infer<typeof updateSchema>;
      const patch: Record<string, unknown> = {};
      if (body.assignedTo !== undefined) patch.assigned_to = body.assignedTo;
      if (body.status !== undefined) patch.status = body.status;
      if (body.dueDate !== undefined) patch.due_date = body.dueDate;
      if (body.notes !== undefined) patch.notes = body.notes;

      const { data, error } = await supabaseAdmin
        .from('maintenance_records')
        .update(patch)
        .eq('id', id)
        .select('*')
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        next(new AppError(404, 'MAINTENANCE_NOT_FOUND', 'Maintenance record not found'));
        return;
      }

      if (body.status === 'repaired' || body.status === 'verified') {
        await supabaseAdmin
          .from('hazards')
          .update({ status: 'repaired' })
          .eq('id', data.hazard_id);
      }

      res.json({ record: data });
    } catch (err) {
      next(err);
    }
  }
);
