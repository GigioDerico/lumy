-- supabase/migrations/060_fix_fluxo_caixa_kpis_order_by.sql

-- ============================================================
-- FIX: get_fluxo_caixa_kpis — corrige ORDER BY em jsonb_agg
-- O Postgres não permite ORDER BY com colunas internas da
-- subquery no jsonb_agg. A ordenação deve ser feita dentro
-- da subquery (via ORDER BY na query interna).
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_fluxo_caixa_kpis(
  p_salon_id uuid,
  p_start    timestamptz,
  p_end      timestamptz,
  p_group_by text   -- 'day' | 'week' | 'month'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entradas integer := 0;
  v_saidas   integer := 0;
  v_saldo    integer := 0;
  v_margem   numeric := 0;
  v_resumo   jsonb   := '[]'::jsonb;
BEGIN
  SELECT COALESCE(SUM(amount), 0)
  INTO v_entradas
  FROM public.payment_records
  WHERE salon_id = p_salon_id
    AND status = 'aprovado'
    AND paid_at >= p_start
    AND paid_at < p_end;

  SELECT COALESCE(SUM(amount), 0)
  INTO v_saidas
  FROM public.expenses
  WHERE salon_id = p_salon_id
    AND deleted_at IS NULL
    AND paid_at IS NOT NULL
    AND paid_at >= p_start
    AND paid_at < p_end;

  v_saldo  := v_entradas - v_saidas;
  v_margem := CASE WHEN v_entradas > 0
    THEN ROUND((v_saldo::numeric / v_entradas) * 100, 1)
    ELSE 0
  END;

  IF p_group_by = 'day' THEN
    SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
    INTO v_resumo
    FROM (
      SELECT
        to_char(period_day, 'YYYY-MM-DD') AS key,
        to_char(period_day, 'DD/MM') AS label,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE 0 END), 0) AS entradas,
        COALESCE(SUM(CASE WHEN tipo = 'saida'   THEN amount ELSE 0 END), 0) AS saidas,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE -amount END), 0) AS saldo
      FROM (
        SELECT (paid_at AT TIME ZONE 'America/Sao_Paulo')::date AS period_day, amount, 'entrada'::text AS tipo
        FROM public.payment_records
        WHERE salon_id = p_salon_id AND status = 'aprovado'
          AND paid_at >= p_start AND paid_at < p_end
        UNION ALL
        SELECT (paid_at AT TIME ZONE 'America/Sao_Paulo')::date AS period_day, amount, 'saida'::text AS tipo
        FROM public.expenses
        WHERE salon_id = p_salon_id AND deleted_at IS NULL AND paid_at IS NOT NULL
          AND paid_at >= p_start AND paid_at < p_end
      ) combined
      GROUP BY period_day
      ORDER BY period_day
    ) row_data;

  ELSIF p_group_by = 'week' THEN
    SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
    INTO v_resumo
    FROM (
      SELECT
        year_num || '-' || LPAD(week_num::text, 2, '0') AS key,
        'Sem ' || week_num || '/' || year_num AS label,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE 0 END), 0) AS entradas,
        COALESCE(SUM(CASE WHEN tipo = 'saida'   THEN amount ELSE 0 END), 0) AS saidas,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE -amount END), 0) AS saldo
      FROM (
        SELECT
          EXTRACT(YEAR FROM (paid_at AT TIME ZONE 'America/Sao_Paulo')::date)::int AS year_num,
          EXTRACT(WEEK FROM (paid_at AT TIME ZONE 'America/Sao_Paulo')::date)::int AS week_num,
          amount, 'entrada'::text AS tipo
        FROM public.payment_records
        WHERE salon_id = p_salon_id AND status = 'aprovado'
          AND paid_at >= p_start AND paid_at < p_end
        UNION ALL
        SELECT
          EXTRACT(YEAR FROM (paid_at AT TIME ZONE 'America/Sao_Paulo')::date)::int AS year_num,
          EXTRACT(WEEK FROM (paid_at AT TIME ZONE 'America/Sao_Paulo')::date)::int AS week_num,
          amount, 'saida'::text AS tipo
        FROM public.expenses
        WHERE salon_id = p_salon_id AND deleted_at IS NULL AND paid_at IS NOT NULL
          AND paid_at >= p_start AND paid_at < p_end
      ) combined
      GROUP BY year_num, week_num
      ORDER BY year_num, week_num
    ) row_data;

  ELSE -- 'month'
    SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
    INTO v_resumo
    FROM (
      SELECT
        year_num || '-' || LPAD(month_num::text, 2, '0') AS key,
        (ARRAY['Jan','Fev','Mar','Abr','Mai','Jun',
               'Jul','Ago','Set','Out','Nov','Dez'])[month_num] || '/' || year_num AS label,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE 0 END), 0) AS entradas,
        COALESCE(SUM(CASE WHEN tipo = 'saida'   THEN amount ELSE 0 END), 0) AS saidas,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE -amount END), 0) AS saldo
      FROM (
        SELECT
          EXTRACT(YEAR FROM (paid_at AT TIME ZONE 'America/Sao_Paulo')::date)::int AS year_num,
          EXTRACT(MONTH FROM (paid_at AT TIME ZONE 'America/Sao_Paulo')::date)::int AS month_num,
          amount, 'entrada'::text AS tipo
        FROM public.payment_records
        WHERE salon_id = p_salon_id AND status = 'aprovado'
          AND paid_at >= p_start AND paid_at < p_end
        UNION ALL
        SELECT
          EXTRACT(YEAR FROM (paid_at AT TIME ZONE 'America/Sao_Paulo')::date)::int AS year_num,
          EXTRACT(MONTH FROM (paid_at AT TIME ZONE 'America/Sao_Paulo')::date)::int AS month_num,
          amount, 'saida'::text AS tipo
        FROM public.expenses
        WHERE salon_id = p_salon_id AND deleted_at IS NULL AND paid_at IS NOT NULL
          AND paid_at >= p_start AND paid_at < p_end
      ) combined
      GROUP BY year_num, month_num
      ORDER BY year_num, month_num
    ) row_data;
  END IF;

  RETURN jsonb_build_object(
    'entradas', v_entradas,
    'saidas',   v_saidas,
    'saldo',    v_saldo,
    'margem',   v_margem,
    'resumo',   v_resumo
  );
END;
$$;
