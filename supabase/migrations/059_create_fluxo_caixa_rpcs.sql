-- supabase/migrations/059_create_fluxo_caixa_rpcs.sql

-- ============================================================
-- RPC: get_fluxo_caixa_kpis
-- Retorna KPIs globais do período + resumo agrupado por
-- sub-período (day/week/month conforme p_group_by).
-- Entradas = payment_records (status='aprovado')
-- Saídas   = expenses (paid_at IS NOT NULL)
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
    SELECT COALESCE(jsonb_agg(row_data ORDER BY period_day), '[]'::jsonb)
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
    ) row_data;

  ELSIF p_group_by = 'week' THEN
    SELECT COALESCE(jsonb_agg(row_data ORDER BY year_num, week_num), '[]'::jsonb)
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
    ) row_data;

  ELSE -- 'month'
    SELECT COALESCE(jsonb_agg(row_data ORDER BY year_num, month_num), '[]'::jsonb)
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

-- ============================================================
-- RPC: get_movimentacoes
-- Lista paginada de entradas (payment_records aprovados) e
-- saídas (expenses pagas) combinadas, ordenadas por data DESC.
-- p_tipo: 'entrada' | 'saida' | NULL (todos)
-- p_categoria: 'Receita' | 'Despesa Fixa' | ... | NULL (todas)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_movimentacoes(
  p_salon_id  uuid,
  p_start     timestamptz,
  p_end       timestamptz,
  p_tipo      text    DEFAULT NULL,
  p_categoria text    DEFAULT NULL,
  p_page      integer DEFAULT 1,
  p_page_size integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_offset   integer := (GREATEST(p_page, 1) - 1) * p_page_size;
  v_total    bigint  := 0;
  v_entradas integer := 0;
  v_saidas   integer := 0;
  v_data     jsonb   := '[]'::jsonb;
BEGIN
  -- Totais e contagem (sem paginação, com filtros)
  SELECT
    COUNT(*),
    COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN tipo = 'saida'   THEN amount ELSE 0 END), 0)
  INTO v_total, v_entradas, v_saidas
  FROM (
    SELECT 'entrada'::text AS tipo, 'Receita'::text AS categoria, amount
    FROM public.payment_records
    WHERE salon_id = p_salon_id
      AND status = 'aprovado'
      AND paid_at >= p_start AND paid_at < p_end
      AND (p_tipo IS NULL OR p_tipo = 'entrada')
      AND (p_categoria IS NULL OR p_categoria = 'Receita')
    UNION ALL
    SELECT 'saida'::text AS tipo, category AS categoria, amount
    FROM public.expenses
    WHERE salon_id = p_salon_id
      AND deleted_at IS NULL AND paid_at IS NOT NULL
      AND paid_at >= p_start AND paid_at < p_end
      AND (p_tipo IS NULL OR p_tipo = 'saida')
      AND (p_categoria IS NULL OR category = p_categoria)
  ) combined;

  -- Dados paginados
  SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_data
  FROM (
    SELECT
      id::text,
      'entrada'::text AS tipo,
      paid_at AS date,
      COALESCE(
        description,
        CASE WHEN cashier_ticket_id IS NOT NULL THEN 'Pagamento de Comanda' ELSE 'Pagamento Avulso' END
      ) AS descricao,
      'Receita'::text AS categoria,
      amount
    FROM public.payment_records
    WHERE salon_id = p_salon_id
      AND status = 'aprovado'
      AND paid_at >= p_start AND paid_at < p_end
      AND (p_tipo IS NULL OR p_tipo = 'entrada')
      AND (p_categoria IS NULL OR p_categoria = 'Receita')
    UNION ALL
    SELECT
      id::text,
      'saida'::text AS tipo,
      paid_at AS date,
      description AS descricao,
      category AS categoria,
      amount
    FROM public.expenses
    WHERE salon_id = p_salon_id
      AND deleted_at IS NULL AND paid_at IS NOT NULL
      AND paid_at >= p_start AND paid_at < p_end
      AND (p_tipo IS NULL OR p_tipo = 'saida')
      AND (p_categoria IS NULL OR category = p_categoria)
    ORDER BY date DESC
    LIMIT p_page_size
    OFFSET v_offset
  ) row_data;

  RETURN jsonb_build_object(
    'data',     v_data,
    'total',    v_total,
    'entradas', v_entradas,
    'saidas',   v_saidas,
    'saldo',    v_entradas - v_saidas
  );
END;
$$;
