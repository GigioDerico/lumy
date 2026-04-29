DROP FUNCTION IF EXISTS public.get_cash_flow_today(uuid);

CREATE OR REPLACE FUNCTION public.get_cash_flow_today(p_salon_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := CURRENT_DATE;
  v_dinheiro integer := 0;
  v_pix integer := 0;
  v_cartao integer := 0;
  v_entradas_total integer := 0;
  v_vales_pagos integer := 0;
  v_despesas integer := 0;
  v_saidas_total integer := 0;
  v_lucro_liquido integer := 0;
  v_timestamp text := '';
BEGIN
  SELECT
    COALESCE(SUM(CASE WHEN LOWER(ct.payment_method) = 'dinheiro' THEN ct.total_amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN LOWER(ct.payment_method) = 'pix' THEN ct.total_amount ELSE 0 END), 0),
    COALESCE(
      SUM(
        CASE
          WHEN LOWER(ct.payment_method) IN ('cartão', 'cartao') THEN ct.total_amount
          ELSE 0
        END
      ),
      0
    ),
    COALESCE(SUM(ct.total_amount), 0)
  INTO
    v_dinheiro,
    v_pix,
    v_cartao,
    v_entradas_total
  FROM public.cashier_tickets ct
  WHERE ct.salon_id = p_salon_id
    AND ct.is_paid = true
    AND ct.deleted_at IS NULL
    AND ct.close_time IS NOT NULL
    AND DATE(ct.close_time) = v_today;

  SELECT COALESCE(SUM(ea.amount), 0)
  INTO v_vales_pagos
  FROM public.employee_advances ea
  WHERE ea.salon_id = p_salon_id
    AND ea.status = 'approved'
    AND ea.paid_at IS NOT NULL
    AND DATE(ea.paid_at) = v_today;

  v_saidas_total := v_vales_pagos + v_despesas;
  v_lucro_liquido := v_entradas_total - v_saidas_total;
  v_timestamp := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

  RETURN jsonb_build_object(
    'status', 'ok',
    'data', jsonb_build_object(
      'date', to_char(v_today, 'YYYY-MM-DD'),
      'entradas_cents', jsonb_build_object(
        'dinheiro', v_dinheiro,
        'pix', v_pix,
        'cartao', v_cartao,
        'total', v_entradas_total
      ),
      'saidas_cents', jsonb_build_object(
        'vales_pagos', v_vales_pagos,
        'despesas', v_despesas,
        'total', v_saidas_total
      ),
      'lucro_liquido_cents', v_lucro_liquido,
      'por_forma_pagamento_cents', jsonb_build_object(
        'dinheiro', jsonb_build_object(
          'entrada', v_dinheiro,
          'saida', 0,
          'saldo', v_dinheiro
        ),
        'pix', jsonb_build_object(
          'entrada', v_pix,
          'saida', 0,
          'saldo', v_pix
        ),
        'cartao', jsonb_build_object(
          'entrada', v_cartao,
          'saida', 0,
          'saldo', v_cartao
        )
      ),
      'timestamp', v_timestamp
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_cash_flow_today(uuid) FROM public;
REVOKE ALL ON FUNCTION public.get_cash_flow_today(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_cash_flow_today(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_cash_flow_today(uuid) TO service_role;
