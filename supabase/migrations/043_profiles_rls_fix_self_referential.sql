-- A policy anterior usava subconsulta auto-referencial em profiles, o que pode
-- causar comportamento inesperado no Supabase. A solução recomendada é uma
-- função SECURITY DEFINER que lê profiles sem passar pelo RLS.

CREATE OR REPLACE FUNCTION public.viewer_admin_salon_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT salon_id
  FROM public.profiles
  WHERE user_id = auth.uid()
    AND role = 'admin'
    AND is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.viewer_admin_salon_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.viewer_admin_salon_id() FROM anon;
GRANT EXECUTE ON FUNCTION public.viewer_admin_salon_id() TO authenticated;

-- Recriar policies usando a função em vez da subconsulta auto-referencial
DROP POLICY IF EXISTS "profiles: admin read salon" ON public.profiles;
CREATE POLICY "profiles: admin read salon"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (salon_id = public.viewer_admin_salon_id());

DROP POLICY IF EXISTS "profiles: admin update salon" ON public.profiles;
CREATE POLICY "profiles: admin update salon"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (salon_id = public.viewer_admin_salon_id())
  WITH CHECK (salon_id = public.viewer_admin_salon_id());
