-- supabase/migrations/058_fix_vendas_kpis_add_valor_total.sql

-- ============================================================
-- FIX: get_vendas_kpis — adiciona valorTotal (soma do período)
-- O campo totalVendas era COUNT(*), o que mostrava quantidade
-- em vez do valor faturado. Agora valorTotal = SUM e 
-- totalVendas permanece como COUNT (quantidade de vendas).
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_vendas_kpis(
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
  v_hoje_start   timestamptz := date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo')
                                  AT TIME ZONE 'America/Sao_Paulo';
  v_hoje_end     timestamptz := v_hoje_start + interval '1 day';
  v_vendas_hoje  integer     := 0;
  v_ticket_medio integer     := 0;
  v_total_vendas bigint      := 0;
  v_valor_total  integer     := 0;
  v_clientes     bigint      := 0;
BEGIN
  -- Vendas de hoje (soma total_amount)
  SELECT COALESCE(SUM(total_amount), 0)::integer
  INTO v_vendas_hoje
  FROM cashier_tickets
  WHERE salon_id = p_salon_id
    AND status = 'finalizada'
    AND close_time >= v_hoje_start
    AND close_time <  v_hoje_end
    AND deleted_at IS NULL;

  -- Métricas do período filtrado
  SELECT
    COALESCE(AVG(total_amount), 0)::integer,
    COUNT(*),
    COALESCE(SUM(total_amount), 0)::integer,
    COUNT(DISTINCT customer_id)
  INTO v_ticket_medio, v_total_vendas, v_valor_total, v_clientes
  FROM cashier_tickets
  WHERE salon_id = p_salon_id
    AND status = 'finalizada'
    AND close_time >= p_start
    AND close_time <  p_end
    AND deleted_at IS NULL;

  RETURN jsonb_build_object(
    'vendasHoje',        v_vendas_hoje,
    'ticketMedio',       v_ticket_medio,
    'totalVendas',       v_total_vendas,
    'valorTotal',        v_valor_total,
    'clientesAtendidos', v_clientes
  );
END;
$$;
