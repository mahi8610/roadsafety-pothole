-- 005_rls.sql
-- Row Level Security enabled on every table.
-- Privacy guarantees:
--   * Journeys are visible ONLY to their owner (authorities cannot read them).
--   * Reports and passes carry anon_id only, never user_id.

CREATE OR REPLACE FUNCTION public.is_role(role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = is_role.role
  );
$$;

CREATE OR REPLACE FUNCTION public.current_anon_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.anon_id
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazard_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazard_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

-- profiles: user reads/updates own row only (and cannot self-escalate role)
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND public.is_role(role));

-- journeys: ONLY owner can select/insert/update (authorities: none)
DROP POLICY IF EXISTS journeys_select_own ON public.journeys;
CREATE POLICY journeys_select_own ON public.journeys
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS journeys_insert_own ON public.journeys;
CREATE POLICY journeys_insert_own ON public.journeys
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS journeys_update_own ON public.journeys;
CREATE POLICY journeys_update_own ON public.journeys
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- hazard_reports: driver inserts own anon_id; reads own anon_id; authority/admin read all
DROP POLICY IF EXISTS hazard_reports_insert_own ON public.hazard_reports;
CREATE POLICY hazard_reports_insert_own ON public.hazard_reports
  FOR INSERT WITH CHECK (anon_id = public.current_anon_id());

DROP POLICY IF EXISTS hazard_reports_select_own_or_authority ON public.hazard_reports;
CREATE POLICY hazard_reports_select_own_or_authority ON public.hazard_reports
  FOR SELECT USING (
    anon_id = public.current_anon_id()
    OR public.is_role('authority')
    OR public.is_role('admin')
  );

-- hazard_passes: driver inserts own anon_id; reads own anon_id; authority/admin read all
DROP POLICY IF EXISTS hazard_passes_insert_own ON public.hazard_passes;
CREATE POLICY hazard_passes_insert_own ON public.hazard_passes
  FOR INSERT WITH CHECK (anon_id = public.current_anon_id());

DROP POLICY IF EXISTS hazard_passes_select_own_or_authority ON public.hazard_passes;
CREATE POLICY hazard_passes_select_own_or_authority ON public.hazard_passes
  FOR SELECT USING (
    anon_id = public.current_anon_id()
    OR public.is_role('authority')
    OR public.is_role('admin')
  );

-- hazards: any signed-in user may select; only service role or authority/admin may update
DROP POLICY IF EXISTS hazards_select_authenticated ON public.hazards;
CREATE POLICY hazards_select_authenticated ON public.hazards
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS hazards_update_authority ON public.hazards;
CREATE POLICY hazards_update_authority ON public.hazards
  FOR UPDATE
  USING (public.is_role('authority') OR public.is_role('admin'))
  WITH CHECK (public.is_role('authority') OR public.is_role('admin'));

-- maintenance_records: authority/admin full access; others none
DROP POLICY IF EXISTS maintenance_authority_all ON public.maintenance_records;
CREATE POLICY maintenance_authority_all ON public.maintenance_records
  FOR ALL
  USING (public.is_role('authority') OR public.is_role('admin'))
  WITH CHECK (public.is_role('authority') OR public.is_role('admin'));

-- alerts: own rows only
DROP POLICY IF EXISTS alerts_select_own ON public.alerts;
CREATE POLICY alerts_select_own ON public.alerts
  FOR SELECT USING (anon_id = public.current_anon_id());

DROP POLICY IF EXISTS alerts_insert_own ON public.alerts;
CREATE POLICY alerts_insert_own ON public.alerts
  FOR INSERT WITH CHECK (anon_id = public.current_anon_id());

-- app_config: read for signed-in, write for admin
DROP POLICY IF EXISTS app_config_select_authenticated ON public.app_config;
CREATE POLICY app_config_select_authenticated ON public.app_config
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS app_config_write_admin ON public.app_config;
CREATE POLICY app_config_write_admin ON public.app_config
  FOR ALL
  USING (public.is_role('admin'))
  WITH CHECK (public.is_role('admin'));
