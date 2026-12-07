-- 009_realtime.sql
-- Enable Supabase Realtime broadcasts for hazards and maintenance_records
-- so both Mobile and Dashboard maps update live without refreshing.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'hazards'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.hazards;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'maintenance_records'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.maintenance_records;
  END IF;
END $$;
