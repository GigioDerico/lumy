-- supabase/migrations/061_fix_despesas_kpis_nested_aggregate.sql

-- ============================================================
-- FIX: get_despesas_kpis — corrige nested aggregate functions
-- jsonb_agg() não pode conter SUM() dentro de jsonb_build_object()
-- na mesma query. A solução é fazer o GROUP BY em subquery
-- e depois aplicar jsonb_agg no resultado.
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

  SELECT COALESCE(jsonb_agg(cat_data ORDER BY cat_data->>'amount' DESC), '[]'::jsonb)
  INTO v_categories
  FROM (
    SELECT jsonb_build_object(
      'category', category,
      'amount', COALESCE(SUM(amount), 0),
      'percent', CASE WHEN v_total > 0
        THEN ROUND((SUM(amount)::numeric / v_total) * 100, 1)
        ELSE 0 END
    ) AS cat_data
    FROM public.expenses
    WHERE salon_id = p_salon_id
      AND deleted_at IS NULL
      AND due_date >= p_start::date
      AND due_date <= p_end::date
    GROUP BY category
  ) sub;

  RETURN jsonb_build_object(
    'total',      v_total,
    'pagas',      v_pagas,
    'pendentes',  v_pendentes,
    'vencidas',   v_vencidas,
    'categories', v_categories
  );
END;
$$;
