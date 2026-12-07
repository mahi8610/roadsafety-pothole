# RoadSafe System Architecture

## 1. Component Responsibilities
- **Mobile (`/mobile`)**: Samples 50 Hz Accelerometer + Gyroscope and 1 Hz GPS (`expo-task-manager`), runs the pure TypeScript `Detector` on-device, queues detected `DetectedEvent`s in `expo-sqlite`, syncs batches when online, caches nearby hazards for offline voice alerts (`expo-speech` in English/Tamil), and records pass events.
- **Backend (`/backend`)**: Validates Supabase JWTs, enforces role guards (`driver`, `authority`, `admin`), validates all inputs with `zod`, clusters reports within 15 m via PostGIS, computes weighted centroids (`1/accuracy^2`), confidence, severity, and `possibly_repaired` transitions, and serves analytics endpoints.
- **Database (`/supabase`)**: PostgreSQL + PostGIS with Row Level Security on every table (`profiles`, `journeys`, `hazards`, `hazard_reports`, `hazard_passes`, `maintenance_records`, `alerts`, `app_config`).
- **Dashboard (`/dashboard`)**: Vite + React portal for municipal authorities with Leaflet clustering, `leaflet.heat` severity heatmaps, Recharts analytics, `@dnd-kit` maintenance kanban, CSV reports, and `app_config` settings.

## 2. Privacy-by-Design Boundaries
1. **No raw sensor uploads**: 50 Hz sensor streams never leave the phone; only compact detected events are uploaded.
2. **Anonymous reporting**: `hazard_reports` and `hazard_passes` store `anon_id` (a separate random UUID per profile), never `user_id`.
3. **Private journeys**: `journeys` are readable and writable **only** by their owner (`auth.uid() = user_id`). Authorities have zero access to `journeys`.
