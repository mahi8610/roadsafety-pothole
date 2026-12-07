-- 006_seed_config.sql
-- Initial tunable configuration values from Section F.

INSERT INTO public.app_config (key, value)
VALUES
  ('cluster_radius_m', '15'::jsonb),
  ('min_speed_kmh', '15'::jsonb),
  ('max_gps_accuracy_m', '25'::jsonb),
  ('likely_reporters', '2'::jsonb),
  ('confirmed_reporters', '3'::jsonb),
  ('repeat_gap_minutes', '60'::jsonb),
  ('repaired_passes', '5'::jsonb),
  ('pass_radius_m', '20'::jsonb),
  ('alert_distance_default_m', '150'::jsonb),
  ('alert_heading_tolerance_deg', '45'::jsonb),
  ('event_cooldown_ms', '3000'::jsonb),
  ('upload_interval_seconds', '120'::jsonb)
ON CONFLICT (key) DO NOTHING;
