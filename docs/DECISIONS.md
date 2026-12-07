# Architecture & Engineering Decisions

One line per important decision with date and reason.

- 2026-11-30 | Monorepo layout uses independent npm packages (`backend/`, `dashboard/`, `mobile/`, `tools/`) without Turborepo/Nx to keep tooling simple and easy to debug.
- 2026-11-30 | Backend uses `pino` + `pino-http` for structured JSON logging because it is fast, low-overhead, and standard in Express/Node services.
- 2026-11-30 | Dashboard uses `@dnd-kit` (planned for Phase 5) and `leaflet` + `leaflet.heat` with OpenStreetMap tiles to avoid paid map API keys.
- 2026-11-30 | Mobile uses React Navigation (`@react-navigation/native`) over `expo-router` for explicit screen wiring alongside background task manager setup.
- 2026-11-30 | Supabase RLS helper `is_role()` uses `SECURITY DEFINER` with `search_path = public` to avoid recursive policy checks on `profiles`.
- 2026-11-30 | RLS verification is implemented in TypeScript (`/tools/rls-test.ts`) using `@supabase/supabase-js` so it runs against a hosted Supabase project without needing local `psql` or Docker.
- 2026-11-30 | Phase 1 CSV recorder writes 5-second buffered part files and merges on export to avoid O(n^2) file rewrites at 50 Hz.
- 2026-11-30 | Phase 1 implements both Mode A (screen-off foreground service) and Mode B (`expo-keep-awake` + black dimmed overlay) so 50 Hz sensors keep running on Android devices that throttle sensors when locked.
- 2026-11-30 | Phase 2 detection engine uses 3D low-pass gravity removal + 3D Euclidean magnitude + 3D gyro magnitude so detection and turning rejection are orientation-independent.
- 2026-11-30 | Phase 2 braking/accel rejection uses a 500 ms GPS speed lookback window so pre-braking steady speed does not dilute sudden braking detection.
- 2026-11-30 | Phase 3 enforces `uniqueAnonCount >= 2` to reach `confirmed` status so a single user can never confirm a hazard alone even across multiple days.
- 2026-11-30 | Phase 3 `/api/analytics/by-area` groups hazards into 0.01-degree (~1 km) spatial grid cells to avoid external geocoding dependencies.
- 2026-11-30 | Phase 4 uses `react-native-maps` with OpenStreetMap `<UrlTile>` so no paid Google Maps API key is required in the EAS dev build.
- 2026-11-30 | Phase 4 stores the offline upload queue, hazard cache, and user settings in `expo-sqlite` (`roadsafe.db`) so queued reports survive airplane mode and app restarts.
- 2026-11-30 | Phase 5 uses Vitest + React Testing Library for dashboard component tests and `@dnd-kit/core` for the Maintenance Kanban board.
- 2026-12-01 | Phase 6 adds a dedicated 30 req/min rate limiter on batch ingestion endpoints and documents Render + Vercel/Netlify + EAS production for deployment.
- 2026-12-02 | Adopted unified Google Maps Light (`#F8FAFC`/`#FFFFFF`/`#1A73E8`) + Dark Driving HUD (`#111827`/`#0B8043`) theme across Mobile and Dashboard per user request.
- 2026-12-02 | Finalized Mobile UI to Google Maps Classic White everywhere (including Daylight Navigation HUD), 3 bottom tabs (`Explore` | `Saved` | `Settings`), uncluttered Explore map with Layers bottom sheet (`Default`/`Satellite` + `Traffic`/`Road Hazards`), debounced auto-search, and Place/Hazard preview cards.
