-- supabase/migrations/053_create_despesas_vales_rpcs.sql

-- ============================================================
-- RPC: get_despesas_kpis
-- Retorna KPIs e breakdown por categoria para o mês informado.
-- p_start e p_end são timestamps UTC (início e fim do mês).
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_despesas_kpis(
  p_salon_id uuid,
  p_start    timestamptz,
  p_end      timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total       integer := 0;
  v_pagas       integer := 0;
  v_pendentes   integer := 0;
  v_vencidas    integer := 0;
  v_categories  jsonb   := '[]'::jsonb;
BEGIN
  SELECT
    COALESCE(SUM(amount), 0),
    COALESCE(SUM(CASE WHEN paid_at IS NOT NULL THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN paid_at IS NULL AND due_date >= CURRENT_DATE THEN amount ELSE 0 END), 0),
    COALESCE(COUNT(CASE WHEN paid_at IS NULL AND due_date < CURRENT_DATE THEN 1 END), 0)
  INTO v_total, v_pagas, v_pendentes, v_vencidas
  FROM public.expenses
  WHERE salon_id = p_salon_id
    AND deleted_at IS NULL
    AND due_date >= p_start::date
    AND due_date <= p_end::date;

  SELECT jsonb_agg(
    jsonb_build_object(
      'category', category,
      'amount', COALESCE(SUM(amount), 0),
      'percent', CASE WHEN v_total > 0
        THEN ROUND((SUM(amount)::numeric / v_total) * 100, 1)
        ELSE 0 END
    )
  )
  INTO v_categories
  FROM public.expenses
  WHERE salon_id = p_salon_id
    AND deleted_at IS NULL
    AND due_date >= p_start::date
    AND due_date <= p_end::date
  GROUP BY category
  ORDER BY SUM(amount) DESC;

  RETURN jsonb_build_object(
    'total',      v_total,
    'pagas',      v_pagas,
    'pendentes',  v_pendentes,
    'vencidas',   v_vencidas,
    'categories', COALESCE(v_categories, '[]'::jsonb)
  );
END;
$$;

-- ============================================================
-- RPC: get_vales_kpis
-- Retorna KPIs de vales para o mês informado.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_vales_kpis(
  p_salon_id uuid,
  p_start    timestamptz,
  p_end      timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ativos            integer := 0;
  v_total_concedido   integer := 0;
  v_colaboradores     integer := 0;
  v_taxa_quitacao     numeric := 0;
  v_total_mes         integer := 0;
  v_quitados_mes      integer := 0;
BEGIN
  -- Vales ativos (não importa o mês)
  SELECT
    COALESCE(SUM(amount), 0),
    COUNT(DISTINCT employee_id)
  INTO v_ativos, v_colaboradores
  FROM public.employee_advances
  WHERE salon_id = p_salon_id
    AND status IN ('pending', 'approved');

  -- Total concedido no mês + taxa de quitação
  SELECT
    COUNT(CASE WHEN status IN ('approved', 'quitado') THEN 1 END),
    COALESCE(SUM(CASE WHEN status IN ('approved', 'quitado') THEN amount ELSE 0 END), 0),
    COUNT(CASE WHEN status = 'quitado' THEN 1 END)
  INTO v_total_mes, v_total_concedido, v_quitados_mes
  FROM public.employee_advances
  WHERE salon_id = p_salon_id
    AND requested_at >= p_start
    AND requested_at < p_end;

  IF v_total_mes > 0 THEN
    v_taxa_quitacao := ROUND((v_quitados_mes::numeric / v_total_mes) * 100, 1);
  END IF;

  RETURN jsonb_build_object(
    'ativosTotal',      v_ativos,
    'totalConcedido',   v_total_concedido,
    'colaboradoresCount', v_colaboradores,
    'taxaQuitacao',     v_taxa_quitacao
  );
END;
$$;
