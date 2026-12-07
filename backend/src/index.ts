import { createApp } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { initPushListener } from './services/pushService';

initPushListener();
const app = createApp();

app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'RoadSafe backend listening');
});
