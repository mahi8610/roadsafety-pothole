import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './lib/logger';
import { AppError, errorHandler, notFoundHandler } from './middleware/errorHandler';
import { analyticsRouter } from './routes/analytics';
import { hazardsRouter } from './routes/hazards';
import { healthRouter } from './routes/health';
import { journeysRouter } from './routes/journeys';
import { maintenanceRouter } from './routes/maintenance';
import { passesRouter } from './routes/passes';
import { reportsRouter } from './routes/reports';
import { tripsRouter } from './routes/trips';

export function createApp() {
  const app = express();

  app.use(helmet());

  // Enforce explicit CORS allow-list; allow requests with no Origin header (e.g. mobile apps / curl).
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_FORBIDDEN', 'Origin not allowed by CORS'));
      },
    })
  );

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later',
        },
      },
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(pinoHttp({ logger }));

  // Stricter rate limit on batch ingestion endpoints to prevent spam/abuse.
  const batchLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'BATCH_RATE_LIMITED',
        message: 'Too many batch uploads, please try again shortly',
      },
    },
  });
  app.use('/api/reports/batch', batchLimiter);
  app.use('/api/passes/batch', batchLimiter);

  app.use(healthRouter);
  app.use(reportsRouter);
  app.use(passesRouter);
  app.use(hazardsRouter);
  app.use(maintenanceRouter);
  app.use(journeysRouter);
  app.use(analyticsRouter);
  app.use(tripsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
