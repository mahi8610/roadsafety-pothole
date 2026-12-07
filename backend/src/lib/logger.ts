import pino from 'pino';
import { env } from '../config/env';

// Structured JSON logger; silent during automated tests to keep test output clean.
export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
});
