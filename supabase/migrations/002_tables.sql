-- 002_tables.sql
-- Core RoadSafe tables. Re-runnable via IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'driver' CHECK (role IN ('driver', 'authority', 'admin')),
  anon_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  vehicle_type text NOT NULL DEFAULT 'car' CHECK (vehicle_type IN ('car', 'two_wheeler')),
  language text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.journeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  vehicle_type text NOT NULL CHECK (vehicle_type IN ('car', 'two_wheeler')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  distance_m numeric NOT NULL DEFAULT 0,
  event_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hazards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location geography(Point, 4326) NOT NULL,
  hazard_type text NOT NULL CHECK (hazard_type IN ('pothole', 'speed_breaker', 'rough_surface', 'other')),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'likely', 'confirmed', 'possibly_repaired', 'repaired', 'rejected')
  ),
  confidence numeric NOT NULL DEFAULT 0,
  severity numeric NOT NULL DEFAULT 0,
  report_count int NOT NULL DEFAULT 0,
  distinct_reporters int NOT NULL DEFAULT 0,
  last_reported_at timestamptz,
  last_detected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hazard_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_event_id text NOT NULL UNIQUE,
  anon_id uuid NOT NULL,
  journey_id uuid REFERENCES public.journeys(id) ON DELETE SET NULL,
  hazard_id uuid REFERENCES public.hazards(id) ON DELETE SET NULL,
  location geography(Point, 4326) NOT NULL,
  accuracy_m numeric NOT NULL,
  speed_kmh numeric NOT NULL,
  magnitude numeric NOT NULL,
  duration_ms int NOT NULL,
  hazard_type text NOT NULL CHECK (hazard_type IN ('pothole', 'speed_breaker', 'rough_surface', 'other')),
  vehicle_type text NOT NULL CHECK (vehicle_type IN ('car', 'two_wheeler')),
  detected_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hazard_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_event_id text NOT NULL UNIQUE,
  hazard_id uuid NOT NULL REFERENCES public.hazards(id) ON DELETE CASCADE,
  anon_id uuid NOT NULL,
  speed_kmh numeric NOT NULL,
  detected boolean NOT NULL,
  passed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.maintenance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hazard_id uuid NOT NULL REFERENCES public.hazards(id) ON DELETE CASCADE,
  assigned_to text,
  status text NOT NULL DEFAULT 'reported' CHECK (
    status IN ('reported', 'assigned', 'in_progress', 'repaired', 'verified')
  ),
  due_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anon_id uuid NOT NULL,
  hazard_id uuid NOT NULL REFERENCES public.hazards(id) ON DELETE CASCADE,
  sent_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.app_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
