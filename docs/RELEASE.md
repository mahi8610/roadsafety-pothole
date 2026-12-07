# Release & Deployment Guide

## 1. Mobile App (EAS Production Profile)
1. Ensure `mobile/eas.json` has your production config and `mobile/.env` / EAS Secrets contain `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and `EXPO_PUBLIC_API_BASE_URL` (pointing to your deployed Render URL).
2. Build an Android App Bundle (`.aab`) for Play Store or APK for direct distribution:
   ```bash
   cd mobile
   eas build --profile production --platform android
   ```

## 2. Backend API (Render)
1. Push your repo to GitHub.
2. On [Render](https://render.com), create a **New Web Service** connected to your repo:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
3. Set Environment Variables in Render:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (secret — backend only!)
   - `CORS_ORIGINS` (your deployed dashboard URL, e.g. `https://roadsafe-portal.vercel.app`)
   - `NODE_ENV=production`
   - `PORT=4000`
4. Verify `https://<your-render-app>.onrender.com/health?db=true` returns `{"status":"ok","db":"ok"}`.

## 3. Authority Dashboard (Vercel or Netlify)
1. Build command: `npm run build` (Root directory: `dashboard`, Output directory: `dist`).
2. Set Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE_URL` (your Render backend URL)

## 4. Database Backups & Exports
- Supabase free tier provides daily snapshots; you can also export hazards at any time from **Reports -> Download CSV** in the Dashboard or via `pg_dump`.
