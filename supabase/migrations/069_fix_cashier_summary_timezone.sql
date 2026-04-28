-- supabase/migrations/068_fix_cashier_summary_timezone.sql

-- Corrigir RPC para usar timezone America/Sao_Paulo consistentemente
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
  v_dinheiro integer := 0;
  v_pix integer := 0;
  v_cartao integer := 0;
  v_total integer := 0;
  v_transactions_count integer := 0;
  v_vales_paid integer := 0;
  v_other_expenses integer := 0;
  v_total_expenses integer := 0;
  v_withdrawals integer := 0;
  v_expected_total integer := 0;
  v_actual_total integer := 0;
  v_difference integer := 0;
  v_open_amount integer := 0;
  v_opened_by_name text := '';
  v_opened_at timestamptz;
  v_closed_at timestamptz;
  v_closed_by_name text := '';
  v_closed boolean := false;
  v_cash_open jsonb := NULL;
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
    COALESCE(SUM(ct.total_amount), 0),
    COALESCE(COUNT(*), 0)
  INTO
    v_dinheiro,
    v_pix,
    v_cartao,
    v_total,
    v_transactions_count
  FROM public.cashier_tickets ct
  WHERE ct.salon_id = p_salon_id
    AND ct.is_paid = true
    AND DATE(ct.close_time AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo') = v_today
    AND ct.deleted_at IS NULL;

  SELECT COALESCE(SUM(ea.amount), 0)
  INTO v_vales_paid
  FROM public.employee_advances ea
  WHERE ea.salon_id = p_salon_id
    AND ea.status = 'approved'
    AND ea.paid_at IS NOT NULL
    AND DATE(ea.paid_at AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo') = v_today;

  SELECT COALESCE(SUM(cw.amount), 0)
  INTO v_withdrawals
  FROM public.cash_withdrawals cw
  WHERE cw.salon_id = p_salon_id
    AND cw.business_date = v_today;

  v_total_expenses := v_vales_paid + v_other_expenses + v_withdrawals;
  v_expected_total := v_total;
  v_actual_total := v_expected_total - v_total_expenses;
  v_difference := v_actual_total - v_expected_total;

  SELECT
    cds.open_amount,
    COALESCE(opener.name, cds.opened_by_email),
    cds.opened_at,
    cds.closed_at,
    COALESCE(closer.name, cds.closed_by_email),
    (cds.closed_at IS NOT NULL)
  INTO
    v_open_amount,
    v_opened_by_name,
    v_opened_at,
    v_closed_at,
    v_closed_by_name,
    v_closed
  FROM public.cashier_day_sessions cds
  LEFT JOIN public.profiles opener ON opener.user_id = cds.opened_by
  LEFT JOIN public.profiles closer ON closer.user_id = cds.closed_by
  WHERE cds.salon_id = p_salon_id
    AND cds.business_date = v_today
  LIMIT 1;

  IF FOUND THEN
    v_cash_open := jsonb_build_object(
      'amount_cents', v_open_amount,
      'opened_by', v_opened_by_name,
      'opened_at', to_char(v_opened_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'closed_at', CASE WHEN v_closed_at IS NOT NULL THEN to_char(v_closed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') ELSE NULL END,
      'closed_by', v_closed_by_name
    );
  END IF;

  RETURN jsonb_build_object(
    'date', to_char(v_today, 'YYYY-MM-DD'),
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
      'other_expenses', v_other_expenses,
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
