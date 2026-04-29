-- supabase/migrations/072_create_import_sessions.sql

CREATE TABLE IF NOT EXISTS public.import_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  file_name text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('xlsx', 'csv')),
  entity_type text CHECK (entity_type IN ('customers', 'categories', 'services', 'packages')),
  duplicate_strategy text NOT NULL DEFAULT 'block' CHECK (duplicate_strategy IN ('block', 'ignore', 'update')),
  status text NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'validated', 'failed_validation', 'confirmed', 'failed_confirm')),
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_count integer NOT NULL DEFAULT 0,
  updated_count integer NOT NULL DEFAULT 0,
  ignored_count integer NOT NULL DEFAULT 0,
  error_count integer NOT NULL DEFAULT 0,
  warning_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz
);

CREATE INDEX IF NOT EXISTS import_sessions_salon_created_idx
  ON public.import_sessions (salon_id, created_at DESC);

CREATE INDEX IF NOT EXISTS import_sessions_created_by_idx
  ON public.import_sessions (created_by, created_at DESC);

CREATE TABLE IF NOT EXISTS public.import_session_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.import_sessions(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type IN ('customers', 'categories', 'services', 'packages')),
  sheet_name text NOT NULL,
  row_number integer NOT NULL,
  status text NOT NULL CHECK (status IN ('valid', 'warning', 'error', 'ignored', 'created', 'updated')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  normalized_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS import_session_rows_session_idx
  ON public.import_session_rows (session_id, entity_type, row_number);

CREATE INDEX IF NOT EXISTS import_session_rows_status_idx
  ON public.import_session_rows (session_id, status);

ALTER TABLE public.import_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_session_rows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "import_sessions_select_by_salon_admin" ON public.import_sessions;
CREATE POLICY "import_sessions_select_by_salon_admin"
  ON public.import_sessions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = import_sessions.salon_id
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_sessions_insert_by_salon_admin" ON public.import_sessions;
CREATE POLICY "import_sessions_insert_by_salon_admin"
  ON public.import_sessions FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = import_sessions.salon_id
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_sessions_update_by_salon_admin" ON public.import_sessions;
CREATE POLICY "import_sessions_update_by_salon_admin"
  ON public.import_sessions FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = import_sessions.salon_id
      AND p.role = 'admin'
      AND p.is_active = true
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = import_sessions.salon_id
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_session_rows_select_by_session_salon_admin" ON public.import_session_rows;
CREATE POLICY "import_session_rows_select_by_session_salon_admin"
  ON public.import_session_rows FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.import_sessions s
    JOIN public.profiles p ON p.salon_id = s.salon_id
    WHERE s.id = import_session_rows.session_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_session_rows_insert_by_session_salon_admin" ON public.import_session_rows;
CREATE POLICY "import_session_rows_insert_by_session_salon_admin"
  ON public.import_session_rows FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.import_sessions s
    JOIN public.profiles p ON p.salon_id = s.salon_id
    WHERE s.id = import_session_rows.session_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "import_session_rows_update_by_session_salon_admin" ON public.import_session_rows;
CREATE POLICY "import_session_rows_update_by_session_salon_admin"
  ON public.import_session_rows FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.import_sessions s
    JOIN public.profiles p ON p.salon_id = s.salon_id
    WHERE s.id = import_session_rows.session_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = true
  ))
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.import_sessions s
    JOIN public.profiles p ON p.salon_id = s.salon_id
    WHERE s.id = import_session_rows.session_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = true
  ));
