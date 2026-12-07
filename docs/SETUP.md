# RoadSafe Setup Guide (Phase 0)

This guide walks you through setting up Supabase, environment variables, and running each part of RoadSafe.

## Prerequisites

- **Node.js 20+** and **npm** (`node -v`, `npm -v`)
- **Git**
- A free **Supabase** account and project ([https://supabase.com](https://supabase.com))
- An **Expo** account (needed in Phase 1+ for EAS development builds)

---

## 1. Create Your Supabase Project

1. Go to [https://supabase.com/dashboard](https://supabase.com/dashboard) and click **New Project**.
2. Choose a project name (e.g. `roadsafe`), set a strong database password, and pick the closest region (e.g. **Mumbai / ap-south-1**).
3. Wait ~2 minutes for the database to finish provisioning.
4. Go to **Project Settings -> API** and copy:
   - **Project URL** (`SUPABASE_URL`)
   - **anon public** key (`SUPABASE_ANON_KEY`)
   - **service_role** key (`SUPABASE_SERVICE_ROLE_KEY`) — **keep this secret! Never put it in `mobile/` or `dashboard/`.**

---

## 2. Run Database Migrations

You can run the SQL migrations using the **Supabase SQL Editor** (simplest, no CLI required) or the Supabase CLI.

### Option A: Supabase SQL Editor (Recommended for beginners)
1. Open your Supabase project -> **SQL Editor** -> **New query**.
2. Run each file in `supabase/migrations/` **in exact numerical order**:
   1. `001_extensions.sql`
   2. `002_tables.sql`
   3. `003_indexes.sql`
   4. `004_triggers.sql`
   5. `005_rls.sql`
   6. `006_seed_config.sql`
3. Verify in **Table Editor** that `profiles`, `journeys`, `hazards`, `hazard_reports`, `hazard_passes`, `maintenance_records`, `alerts`, and `app_config` exist.

### Option B: Supabase CLI
If you have the Supabase CLI linked to your project:
```bash
supabase db push
```

---

## 3. Configure Environment Variables

Copy each `.env.example` to `.env` and fill in your Supabase keys:

### Backend (`backend/.env`)
```bash
cd backend
cp .env.example .env
```
Fill in:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `PORT=4000`
- `CORS_ORIGINS=http://localhost:5173`
- `NODE_ENV=development`

### Dashboard (`dashboard/.env`)
```bash
cd dashboard
cp .env.example .env
```
Fill in:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_BASE_URL=http://localhost:4000`

### Mobile (`mobile/.env`)
```bash
cd mobile
cp .env.example .env
```
Fill in:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_PUBLIC_API_BASE_URL=http://localhost:4000`

*(Note: When testing on a physical phone later, replace `localhost` with your computer's local Wi-Fi IP address, e.g. `http://192.168.1.50:4000`.)*

---

## 4. Install & Run Each App

### Backend
```bash
cd backend
npm install
npm test
npm run dev
```
Verify health endpoint in your browser or terminal:
```bash
curl http://localhost:4000/health
```
Expected response: `{"status":"ok","time":"..."}`.

### Dashboard
```bash
cd dashboard
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### Mobile
```bash
cd mobile
npm install
npx expo start --dev-client
```
*(In Phase 1 we will create the Android EAS development build APK to install on your phone.)*

---

## 5. Run the RLS Security Tests

The script `tools/rls-test.ts` creates temporary test users (2 drivers, 1 authority), tests all Row Level Security rules, and cleans up the test users afterward.

```bash
cd tools
npm install
npm run test:rls
```
*(It reads `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` from `../backend/.env` or `tools/.env`.)*

---

## 6. Promote a User to Authority or Admin

By default, every newly signed-up user gets `role = 'driver'`. To promote a user to `authority` or `admin`:
1. Have the user sign up via Supabase Auth (or create them in **Authentication -> Users**).
2. Open **SQL Editor** in Supabase and run:
```sql
UPDATE public.profiles
SET role = 'authority'
WHERE id = 'USER_UUID_HERE';
```
(Replace `'authority'` with `'admin'` if needed.)
