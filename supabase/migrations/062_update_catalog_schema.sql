-- supabase/migrations/062_update_catalog_schema.sql

-- ============================================================
-- 1. Adaptar tabela categories para suportar catálogo por salão
-- ============================================================

-- Adicionar salon_id (nullable primeiro para compatibilidade)
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS salon_id uuid REFERENCES public.salons(id) ON DELETE CASCADE;

-- Adicionar campos visuais e de controle
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS color text DEFAULT '#6366f1',
  ADD COLUMN IF NOT EXISTS icon text DEFAULT 'box',
  ADD COLUMN IF NOT EXISTS active boolean DEFAULT true;

-- Atualizar registros existentes sem salon_id (marca como ativos)
UPDATE public.categories
SET active = true
WHERE active IS NULL;

-- Remover unique global em name
ALTER TABLE public.categories
  DROP CONSTRAINT IF EXISTS categories_name_key;

-- Criar unique por salão (permitindo mesmo nome em salões diferentes)
CREATE UNIQUE INDEX IF NOT EXISTS categories_salon_name_unique_idx
  ON public.categories (salon_id, name)
  WHERE deleted_at IS NULL;

-- Índice para busca por salão
CREATE INDEX IF NOT EXISTS categories_salon_active_idx
  ON public.categories (salon_id)
  WHERE deleted_at IS NULL AND active = true;

-- ============================================================
-- 2. Criar tabela packages (pacotes de serviços)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.packages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id         uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  public_id        integer,
  name             text NOT NULL,
  description      text,
  duration_minutes integer NOT NULL DEFAULT 0,
  discount_percent integer NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  price            integer NOT NULL, -- preço final em centavos
  original_price   integer NOT NULL, -- preço original em centavos
  active           boolean NOT NULL DEFAULT true,
  deleted_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Sequence para public_id
CREATE SEQUENCE IF NOT EXISTS public.packages_public_id_seq
  OWNED BY public.packages.public_id;

ALTER TABLE public.packages
  ALTER COLUMN public_id SET DEFAULT nextval('public.packages_public_id_seq');

-- Índices
CREATE UNIQUE INDEX IF NOT EXISTS packages_public_id_idx
  ON public.packages (public_id);

CREATE UNIQUE INDEX IF NOT EXISTS packages_salon_name_active_idx
  ON public.packages (salon_id, name)
  WHERE deleted_at IS NULL AND active = true;

CREATE INDEX IF NOT EXISTS packages_salon_active_idx
  ON public.packages (salon_id, created_at DESC)
  WHERE deleted_at IS NULL AND active = true;

-- Trigger updated_at
DROP TRIGGER IF EXISTS set_packages_updated_at ON public.packages;
CREATE TRIGGER set_packages_updated_at
  BEFORE UPDATE ON public.packages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "packages_select_by_salon" ON public.packages;
CREATE POLICY "packages_select_by_salon"
  ON public.packages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = packages.salon_id
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "packages_insert_by_salon" ON public.packages;
CREATE POLICY "packages_insert_by_salon"
  ON public.packages FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = packages.salon_id
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "packages_update_by_salon" ON public.packages;
CREATE POLICY "packages_update_by_salon"
  ON public.packages FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.salon_id = packages.salon_id
      AND p.is_active = true
  ));

-- ============================================================
-- 3. Criar tabela package_services (relacionamento N:N)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.package_services (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id  uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  service_id  uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE(package_id, service_id)
);

CREATE INDEX IF NOT EXISTS package_services_package_idx
  ON public.package_services (package_id);

CREATE INDEX IF NOT EXISTS package_services_service_idx
  ON public.package_services (service_id);

ALTER TABLE public.package_services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "package_services_select_by_salon" ON public.package_services;
CREATE POLICY "package_services_select_by_salon"
  ON public.package_services FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.packages pkg
    JOIN public.profiles p ON p.salon_id = pkg.salon_id
    WHERE pkg.id = package_services.package_id
      AND p.user_id = auth.uid()
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "package_services_insert_by_salon" ON public.package_services;
CREATE POLICY "package_services_insert_by_salon"
  ON public.package_services FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.packages pkg
    JOIN public.profiles p ON p.salon_id = pkg.salon_id
    WHERE pkg.id = package_services.package_id
      AND p.user_id = auth.uid()
      AND p.is_active = true
  ));

DROP POLICY IF EXISTS "package_services_delete_by_salon" ON public.package_services;
CREATE POLICY "package_services_delete_by_salon"
  ON public.package_services FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.packages pkg
    JOIN public.profiles p ON p.salon_id = pkg.salon_id
    WHERE pkg.id = package_services.package_id
      AND p.user_id = auth.uid()
      AND p.is_active = true
  ));

-- ============================================================
-- 4. Atualizar RPC get_categories para incluir novos campos
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_categories(
  p_salon_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id',            c.id,
        'name',          c.name,
        'description',   c.description,
        'color',         c.color,
        'icon',          c.icon,
        'active',        c.active,
        'service_count', COUNT(s.id)
      ) ORDER BY c.name ASC
    ),
    '[]'::jsonb
  )
  INTO result
  FROM public.categories c
  LEFT JOIN public.services s
    ON s.category_id = c.id
    AND s.deleted_at IS NULL
    AND s.active = true
  WHERE c.salon_id = p_salon_id
    AND c.deleted_at IS NULL
  GROUP BY c.id, c.name, c.description, c.color, c.icon, c.active;

  RETURN result;
END;
$$;

-- ============================================================
-- 5. RPC: get_packages_list
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_packages_list(
  p_salon_id uuid,
  p_search text,
  p_limit integer,
  p_offset integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_search text := CASE
    WHEN p_search IS NULL OR btrim(p_search) = '' THEN NULL
    ELSE '%' || btrim(p_search) || '%'
  END;
  v_total bigint;
  v_rows jsonb;
BEGIN
  SELECT COUNT(*)
    INTO v_total
    FROM public.packages p
   WHERE p.salon_id = p_salon_id
     AND p.deleted_at IS NULL
     AND (
       v_search IS NULL
       OR p.name ILIKE v_search
       OR COALESCE(p.description, '') ILIKE v_search
     );

  SELECT COALESCE(jsonb_agg(row_data ORDER BY created_at_sort DESC), '[]'::jsonb)
    INTO v_rows
    FROM (
      SELECT
        pkg.created_at AS created_at_sort,
        jsonb_build_object(
          'id', pkg.public_id,
          'uuid', pkg.id,
          'name', pkg.name,
          'description', pkg.description,
          'duration_minutes', pkg.duration_minutes,
          'discount_percent', pkg.discount_percent,
          'price', pkg.price,
          'original_price', pkg.original_price,
          'active', pkg.active,
          'services', COALESCE(
            (SELECT jsonb_agg(jsonb_build_object(
              'id', s.public_id,
              'name', s.name
            ) ORDER BY s.name)
             FROM public.package_services ps
             JOIN public.services s ON s.id = ps.service_id
             WHERE ps.package_id = pkg.id
               AND s.deleted_at IS NULL
               AND s.active = true
            ),
            '[]'::jsonb
          ),
          'created_at', to_char(
            pkg.created_at AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS"Z"'
          )
        ) AS row_data
      FROM public.packages pkg
      WHERE pkg.salon_id = p_salon_id
        AND pkg.deleted_at IS NULL
        AND (
          v_search IS NULL
          OR pkg.name ILIKE v_search
          OR COALESCE(pkg.description, '') ILIKE v_search
        )
      ORDER BY pkg.created_at DESC
      LIMIT p_limit
      OFFSET p_offset
    ) src;

  RETURN jsonb_build_object(
    'packages', v_rows,
    'total_count', v_total
  );
END;
$$;
