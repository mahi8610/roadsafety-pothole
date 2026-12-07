# RoadSafe — Smart Pothole & Road Hazard Detection

RoadSafe turns ordinary smartphones mounted in moving vehicles into hands-free road monitoring devices, crowdsourcing hazard validation and repair tracking for municipal authorities.

## Architecture

```mermaid
flowchart LR
  Mobile["Mobile App (Expo Dev Build)\n50Hz Sensors + SQLite Queue"] -->|"POST /api/reports/batch\n(events only, anon_id)"| Backend["Backend API\nExpress + TS + Zod"]
  Mobile -->|"POST /api/passes/batch"| Backend
  Backend -->|"PostGIS Clustering\n& Crowd Scoring"| DB["Supabase PostgreSQL\n+ PostGIS + RLS"]
  DB -->|"Supabase Realtime"| Mobile
  DB -->|"Supabase Realtime"| Dashboard["Authority Dashboard\nReact + Leaflet + Recharts"]
  Dashboard -->|"REST + Auth"| Backend
  Backend -->|"hazard:promoted"| FCM["FCM Push (Optional)"]
```

## 30-Minute Quickstart

1. **Supabase**: Create a free project, open **SQL Editor**, and run `supabase/migrations/001_extensions.sql` through `007_functions.sql` in order (details in [docs/SETUP.md](docs/SETUP.md)).
2. **Environment**: Copy `.env.example` to `.env` in `backend/`, `dashboard/`, and `mobile/`, and fill in your Supabase URL and keys.
3. **Backend**:
   ```bash
   cd backend && npm install && npm test && npm run dev
   ```
4. **Dashboard**:
   ```bash
   cd dashboard && npm install && npm test && npm run dev
   ```
   Promote one user to `authority` in Supabase SQL Editor (`UPDATE public.profiles SET role = 'authority' WHERE id = '...';`) and sign in at `http://localhost:5173`.
5. **Simulator & Metrics** (optional demo data):
   ```bash
   cd tools && npm install && npm run simulate -- --scenario crowd
   ```
6. **Mobile**:
   ```bash
   cd mobile && npm install && npm test && npx expo start --dev-client
   ```

## Documentation
- [Setup Guide](docs/SETUP.md) | [Release & Hosting](docs/RELEASE.md)
- [Architecture](docs/ARCHITECTURE.md) | [API Reference](docs/API.md) | [Scoring Formula](docs/SCORING.md)
- [Real-World Test Plan](docs/TEST_PLAN.md) | [Limitations](docs/LIMITATIONS.md) | [3-Min Demo Script](docs/DEMO_SCRIPT.md)
- [Push Notifications (FCM vs Realtime)](docs/PUSH.md) | [Engineering Decisions](docs/DECISIONS.md)

## Screenshots
> _Add screenshots of Mobile Live Monitoring, Alert Overlay, Dashboard Live Map, Analytics Heatmap, and Maintenance Kanban after your physical device & browser verification._
