-- supabase/migrations/057_create_vendas_pagamentos_rpcs.sql

-- ============================================================
-- RPC: get_vendas_kpis
-- Retorna métricas de vendas (comandas finalizadas).
-- vendasHoje: soma do dia corrente (independente do período filtrado)
-- Demais métricas: no intervalo p_start/p_end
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
    COUNT(DISTINCT customer_id)
  INTO v_ticket_medio, v_total_vendas, v_clientes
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
    'clientesAtendidos', v_clientes
  );
END;
$$;

-- ============================================================
-- RPC: get_pagamentos_kpis
-- totalRecebidoHoje: aprovados do dia (independente do período)
-- aprovadosCount / estornadosCount / taxaAprovacao / distribuicao: no período
-- Nota: spec original tinha "Pagamentos Pendentes" mas 'pendente' não é um
--       status válido no schema — substituído por estornadosCount.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_pagamentos_kpis(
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
  v_hoje_start          timestamptz := date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo')
                                         AT TIME ZONE 'America/Sao_Paulo';
  v_hoje_end            timestamptz := v_hoje_start + interval '1 day';
  v_total_recebido_hoje integer     := 0;
  v_aprovados_count     bigint      := 0;
  v_estornados_count    bigint      := 0;
  v_total_count         bigint      := 0;
  v_taxa_aprovacao      integer     := 0;
  v_distribuicao        jsonb;
BEGIN
  -- Total recebido hoje (apenas aprovados)
  SELECT COALESCE(SUM(amount), 0)::integer
  INTO v_total_recebido_hoje
  FROM payment_records
  WHERE salon_id = p_salon_id
    AND status = 'aprovado'
    AND paid_at >= v_hoje_start
    AND paid_at <  v_hoje_end;

  -- Contagens no período filtrado
  SELECT
    COUNT(CASE WHEN status = 'aprovado'  THEN 1 END),
    COUNT(CASE WHEN status = 'estornado' THEN 1 END),
    COUNT(*)
  INTO v_aprovados_count, v_estornados_count, v_total_count
  FROM payment_records
  WHERE salon_id = p_salon_id
    AND paid_at >= p_start
    AND paid_at <  p_end;

  IF v_total_count > 0 THEN
    v_taxa_aprovacao := ROUND((v_aprovados_count::numeric / v_total_count) * 100)::integer;
  END IF;

  -- Distribuição por forma de pagamento (aprovados no período)
  SELECT jsonb_agg(
    jsonb_build_object(
      'method', payment_method,
      'total',  total_val,
      'count',  cnt
    )
    ORDER BY total_val DESC
  )
  INTO v_distribuicao
  FROM (
    SELECT
      payment_method,
      SUM(amount)::integer AS total_val,
      COUNT(*)             AS cnt
    FROM payment_records
    WHERE salon_id = p_salon_id
      AND status = 'aprovado'
      AND paid_at >= p_start
      AND paid_at <  p_end
    GROUP BY payment_method
  ) sub;

  RETURN jsonb_build_object(
    'totalRecebidoHoje', v_total_recebido_hoje,
    'aprovadosCount',    v_aprovados_count,
    'estornadosCount',   v_estornados_count,
    'taxaAprovacao',     v_taxa_aprovacao,
    'distribuicao',      COALESCE(v_distribuicao, '[]'::jsonb)
  );
END;
$$;
