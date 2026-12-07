import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase';

export const healthRouter = Router();

healthRouter.get('/health', async (req, res) => {
  const time = new Date().toISOString();
  if (req.query.db === 'true') {
    try {
      const { error } = await supabaseAdmin.from('app_config').select('key').limit(1);
      if (error) {
        res.status(503).json({ status: 'degraded', db: 'error', time });
        return;
      }
      res.status(200).json({ status: 'ok', db: 'ok', time });
      return;
    } catch {
      res.status(503).json({ status: 'degraded', db: 'error', time });
      return;
    }
  }

  res.status(200).json({
    status: 'ok',
    time,
  });
});
