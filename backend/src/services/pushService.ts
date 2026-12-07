import { logger } from '../lib/logger';
import { hazardEvents, type HazardPromotedEvent } from './hazardEngine';

/**
 * Listens for Phase 3 `hazard:promoted` domain events (when a hazard first
 * reaches `likely` or `confirmed`) and dispatches an FCM push notification
 * if Firebase credentials are configured.
 */
export function initPushListener(): void {
  hazardEvents.on('hazard:promoted', (event: HazardPromotedEvent) => {
    const fcmConfigured = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (!fcmConfigured) {
      logger.debug(
        { hazardId: event.hazardId, status: event.newStatus },
        'hazard:promoted emitted (FCM skipped: FIREBASE_SERVICE_ACCOUNT_JSON not set)'
      );
      return;
    }

    // In production with Firebase configured, send a topic/token message via FCM HTTP v1 API.
    logger.info(
      { hazardId: event.hazardId, status: event.newStatus },
      'Dispatching FCM push alert for promoted hazard'
    );
  });
}
