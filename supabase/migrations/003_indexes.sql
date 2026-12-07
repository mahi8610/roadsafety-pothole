-- 003_indexes.sql
-- Spatial GIST indexes and btree indexes for fast lookups and clustering.

CREATE INDEX IF NOT EXISTS idx_hazards_location_gist
  ON public.hazards USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_hazard_reports_location_gist
  ON public.hazard_reports USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_hazards_status
  ON public.hazards (status);

CREATE INDEX IF NOT EXISTS idx_hazard_reports_detected_at
  ON public.hazard_reports (detected_at);

CREATE INDEX IF NOT EXISTS idx_hazard_reports_hazard_id
  ON public.hazard_reports (hazard_id);

CREATE INDEX IF NOT EXISTS idx_hazard_passes_hazard_id
  ON public.hazard_passes (hazard_id);
