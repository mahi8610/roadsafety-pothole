# Push Notifications & Realtime Updates

RoadSafe uses two complementary channels so drivers get timely updates without draining battery:

| Channel | When Used | Purpose |
|---|---|---|
| **Supabase Realtime** | App is **open** (`LiveMonitoring` / `LiveHazardMap`) | Live map marker updates as hazards are created or confirmed |
| **Firebase Cloud Messaging (FCM)** | App is **closed / backgrounded** | Push notification when a new `likely` or `confirmed` hazard is promoted near a recent location |

---

## Enabling FCM (Optional)

The mobile app compiles and runs without Firebase (`registerOptionalPushToken()` in `mobile/src/lib/pushNotifications.ts` is guarded). To enable background push notifications:

1. Create a free project in the [Firebase Console](https://console.firebase.google.com).
2. Add an Android app with package name **`com.roadsafe.app`**.
3. Download `google-services.json` and place it at `mobile/google-services.json`.
4. Add `"googleServicesFile": "./google-services.json"` under `expo.android` in `mobile/app.json`.
5. Rebuild your EAS development APK (`eas build --profile development --platform android`).
6. On the backend, set `FIREBASE_SERVICE_ACCOUNT_JSON` in `backend/.env` so `initPushListener()` in `backend/src/services/pushService.ts` dispatches FCM messages on `hazard:promoted` domain events.
