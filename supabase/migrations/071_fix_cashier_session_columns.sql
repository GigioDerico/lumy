-- supabase/migrations/071_fix_cashier_session_columns.sql

-- 1. Garantir que cashier_day_session_id existe em cashier_tickets
ALTER TABLE public.cashier_tickets
ADD COLUMN IF NOT EXISTS cashier_day_session_id uuid
  REFERENCES public.cashier_day_sessions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS cashier_tickets_session_idx
  ON public.cashier_tickets (cashier_day_session_id)
  WHERE cashier_day_session_id IS NOT NULL;

-- 2. Recriar a RPC get_cashier_summary_today com a coluna correta
DROP FUNCTION IF EXISTS public.get_cashier_summary_today(uuid);

CREATE OR REPLACE FUNCTION public.get_cashier_summary_today(p_salon_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET timezone = 'America/Sao_Paulo'
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_session_id          uuid;
  v_session_opened_at   timestamptz;
  v_session_closed_at   timestamptz;
  v_open_amount         integer := 0;
  v_opened_by_name      text := '';
  v_closed_by_name      text := '';
  v_closed              boolean := false;
  v_dinheiro            integer := 0;
  v_pix                 integer := 0;
  v_cartao              integer := 0;
  v_total               integer := 0;
  v_transactions_count  integer := 0;
  v_vales_paid          integer := 0;
  v_withdrawals         integer := 0;
  v_total_expenses      integer := 0;
  v_expected_total      integer := 0;
  v_actual_total        integer := 0;
  v_difference          integer := 0;
  v_cash_open           jsonb := NULL;
BEGIN
  -- Buscar a sessão de caixa ativa ou a última fechada do salão
  SELECT
    cds.id,
    cds.opened_at,
    cds.closed_at,
    cds.open_amount,
    COALESCE(opener.name, cds.opened_by_email),
    COALESCE(closer.name, cds.closed_by_email),
    (cds.closed_at IS NOT NULL)
  INTO
    v_session_id,
    v_session_opened_at,
    v_session_closed_at,
    v_open_amount,
    v_opened_by_name,
    v_closed_by_name,
    v_closed
  FROM public.cashier_day_sessions cds
  LEFT JOIN public.profiles opener ON opener.user_id = cds.opened_by
  LEFT JOIN public.profiles closer ON closer.user_id = cds.closed_by
  WHERE cds.salon_id = p_salon_id
  ORDER BY cds.business_date DESC, cds.opened_at DESC
  LIMIT 1;

  -- Se não houver sessão, retornar zeros
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'date', to_char(v_today, 'YYYY-MM-DD'),
      'session_id', NULL,
      'cash_open', NULL,
      'summary_cents', jsonb_build_object('dinheiro', 0, 'pix', 0, 'cartao', 0, 'total', 0, 'transactions_count', 0),
      'expenses_cents', jsonb_build_object('vales_paid', 0, 'other_expenses', 0, 'withdrawals', 0, 'total_expenses', 0),
      'expected_total_cents', 0,
      'actual_total_cents', 0,
      'difference_cents', 0,
      'closed', false
    );
  END IF;

  -- Calcular resumo de pagamentos das comandas desta sessão
  SELECT
    COALESCE(SUM(CASE WHEN LOWER(ct.payment_method) = 'dinheiro' THEN ct.total_amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN LOWER(ct.payment_method) = 'pix' THEN ct.total_amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN LOWER(ct.payment_method) IN ('cartão', 'cartao') THEN ct.total_amount ELSE 0 END), 0),
    COALESCE(SUM(ct.total_amount), 0),
    COALESCE(COUNT(*), 0)
  INTO
    v_dinheiro,
    v_pix,
    v_cartao,
    v_total,
    v_transactions_count
  FROM public.cashier_tickets ct
  WHERE ct.cashier_day_session_id = v_session_id
    AND ct.is_paid = true
    AND ct.deleted_at IS NULL;

  -- Calcular vales pagos durante a sessão
  SELECT COALESCE(SUM(ea.amount), 0)
  INTO v_vales_paid
  FROM public.employee_advances ea
  WHERE ea.salon_id = p_salon_id
    AND ea.status = 'approved'
    AND ea.paid_at IS NOT NULL
    AND ea.paid_at >= v_session_opened_at
    AND (v_session_closed_at IS NULL OR ea.paid_at <= v_session_closed_at);

  -- Calcular sangrias durante a sessão
  SELECT COALESCE(SUM(cw.amount), 0)
  INTO v_withdrawals
  FROM public.cash_withdrawals cw
  WHERE cw.salon_id = p_salon_id
    AND cw.created_at >= v_session_opened_at
    AND (v_session_closed_at IS NULL OR cw.created_at <= v_session_closed_at);

  -- Totais finais
  v_total_expenses := v_vales_paid + v_withdrawals;
  v_expected_total := v_total;
  v_actual_total := v_expected_total - v_total_expenses + v_open_amount;
  v_difference := v_actual_total - (v_expected_total + v_open_amount);

  -- Montar objeto cash_open
  v_cash_open := jsonb_build_object(
    'amount_cents', v_open_amount,
    'opened_by', v_opened_by_name,
    'opened_at', CASE WHEN v_session_opened_at IS NOT NULL THEN to_char(v_session_opened_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') ELSE NULL END,
    'closed_at', CASE WHEN v_session_closed_at IS NOT NULL THEN to_char(v_session_closed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') ELSE NULL END,
    'closed_by', v_closed_by_name
  );

  RETURN jsonb_build_object(
    'date', to_char(v_today, 'YYYY-MM-DD'),
    'session_id', v_session_id,
    'cash_open', v_cash_open,
    'summary_cents', jsonb_build_object(
      'dinheiro', v_dinheiro,
      'pix', v_pix,
      'cartao', v_cartao,
      'total', v_total,
      'transactions_count', v_transactions_count
    ),
    'expenses_cents', jsonb_build_object(
      'vales_paid', v_vales_paid,
      'other_expenses', 0,
      'withdrawals', v_withdrawals,
      'total_expenses', v_total_expenses
    ),
    'expected_total_cents', v_expected_total,
    'actual_total_cents', v_actual_total,
    'difference_cents', v_difference,
    'closed', v_closed
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_cashier_summary_today(uuid) FROM public;
REVOKE ALL ON FUNCTION public.get_cashier_summary_today(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_cashier_summary_today(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_cashier_summary_today(uuid) TO service_role;
