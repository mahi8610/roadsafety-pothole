-- 007_functions.sql
-- PostGIS spatial helper functions for clustering, nearby queries, bbox queries, and weighted location.

CREATE OR REPLACE FUNCTION public.find_nearest_hazard(
  lon double precision,
  lat double precision,
  htype text,
  radius_m double precision
)
RETURNS TABLE (
  id uuid,
  status text,
  distance_m double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    h.id,
    h.status,
    ST_Distance(
      h.location,
      ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography
    ) AS distance_m
  FROM public.hazards h
  WHERE h.hazard_type = htype
    AND h.status <> 'rejected'
    AND ST_DWithin(
      h.location,
      ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography,
      radius_m
    )
  ORDER BY distance_m ASC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.hazards_nearby(
  lon double precision,
  lat double precision,
  radius_m double precision,
  statuses text[] DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  lon double precision,
  lat double precision,
  distance_m double precision,
  status text,
  hazard_type text,
  severity numeric,
  confidence numeric,
  report_count int,
  distinct_reporters int,
  last_reported_at timestamptz,
  last_detected_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    h.id,
    ST_X(h.location::geometry) AS lon,
    ST_Y(h.location::geometry) AS lat,
    ST_Distance(
      h.location,
      ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography
    ) AS distance_m,
    h.status,
    h.hazard_type,
    h.severity,
    h.confidence,
    h.report_count,
    h.distinct_reporters,
    h.last_reported_at,
    h.last_detected_at
  FROM public.hazards h
  WHERE ST_DWithin(
      h.location,
      ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography,
      radius_m
    )
    AND (
      statuses IS NULL
      OR array_length(statuses, 1) IS NULL
      OR h.status = ANY(statuses)
    )
  ORDER BY distance_m ASC;
$$;

CREATE OR REPLACE FUNCTION public.hazards_in_bbox(
  min_lon double precision,
  min_lat double precision,
  max_lon double precision,
  max_lat double precision,
  statuses text[] DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  lon double precision,
  lat double precision,
  status text,
  hazard_type text,
  severity numeric,
  confidence numeric,
  report_count int,
  distinct_reporters int,
  last_reported_at timestamptz,
  last_detected_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    h.id,
    ST_X(h.location::geometry) AS lon,
    ST_Y(h.location::geometry) AS lat,
    h.status,
    h.hazard_type,
    h.severity,
    h.confidence,
    h.report_count,
    h.distinct_reporters,
    h.last_reported_at,
    h.last_detected_at
  FROM public.hazards h
  WHERE h.location::geometry && ST_MakeEnvelope(min_lon, min_lat, max_lon, max_lat, 4326)
    AND (
      statuses IS NULL
      OR array_length(statuses, 1) IS NULL
      OR h.status = ANY(statuses)
    )
  ORDER BY h.severity DESC;
$$;

CREATE OR REPLACE FUNCTION public.recompute_hazard_location(target_hazard_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w_lon double precision;
  w_lat double precision;
BEGIN
  SELECT
    SUM(ST_X(r.location::geometry) * (1.0 / POWER(GREATEST(r.accuracy_m, 1.0), 2)))
      / SUM(1.0 / POWER(GREATEST(r.accuracy_m, 1.0), 2)),
    SUM(ST_Y(r.location::geometry) * (1.0 / POWER(GREATEST(r.accuracy_m, 1.0), 2)))
      / SUM(1.0 / POWER(GREATEST(r.accuracy_m, 1.0), 2))
  INTO w_lon, w_lat
  FROM public.hazard_reports r
  WHERE r.hazard_id = target_hazard_id;

  IF w_lon IS NOT NULL AND w_lat IS NOT NULL THEN
    UPDATE public.hazards
    SET location = ST_SetSRID(ST_MakePoint(w_lon, w_lat), 4326)::geography
    WHERE id = target_hazard_id;
  END IF;
END;
$$;
