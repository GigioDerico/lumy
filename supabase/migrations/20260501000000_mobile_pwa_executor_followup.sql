-- Follow-up for environments that already applied 20260430_mobile_pwa_adjustments.sql.

DO $$
DECLARE
  v_existing_fk_name name;
BEGIN
  SELECT c.conname
  INTO v_existing_fk_name
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace tn ON tn.oid = t.relnamespace
  JOIN pg_class rt ON rt.oid = c.confrelid
  JOIN pg_namespace rtn ON rtn.oid = rt.relnamespace
  WHERE tn.nspname = 'public'
    AND t.relname = 'employee_advances'
    AND c.contype = 'f'
    AND c.conkey = ARRAY[
      (
        SELECT a.attnum
        FROM pg_attribute a
        WHERE a.attrelid = c.conrelid
          AND a.attname = 'reviewed_by_user_id'
          AND a.attisdropped = false
      )
    ]::smallint[]
    AND rtn.nspname = 'auth'
    AND rt.relname = 'users'
  LIMIT 1;

  IF v_existing_fk_name IS NOT NULL
     AND v_existing_fk_name <> 'employee_advances_reviewed_by_user_fk'
     AND NOT EXISTS (
       SELECT 1
       FROM pg_constraint c
       JOIN pg_class t ON t.oid = c.conrelid
       JOIN pg_namespace n ON n.oid = t.relnamespace
       WHERE n.nspname = 'public'
         AND t.relname = 'employee_advances'
         AND c.conname = 'employee_advances_reviewed_by_user_fk'
     ) THEN
    EXECUTE format(
      'ALTER TABLE public.employee_advances RENAME CONSTRAINT %I TO employee_advances_reviewed_by_user_fk',
      v_existing_fk_name
    );
  ELSIF v_existing_fk_name IS NULL
        AND EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'employee_advances'
            AND column_name = 'reviewed_by_user_id'
        )
        AND NOT EXISTS (
          SELECT 1
          FROM pg_constraint c
          JOIN pg_class t ON t.oid = c.conrelid
          JOIN pg_namespace n ON n.oid = t.relnamespace
          WHERE n.nspname = 'public'
            AND t.relname = 'employee_advances'
            AND c.conname = 'employee_advances_reviewed_by_user_fk'
        ) THEN
    ALTER TABLE public.employee_advances
      ADD CONSTRAINT employee_advances_reviewed_by_user_fk
      FOREIGN KEY (reviewed_by_user_id)
      REFERENCES auth.users(id)
      ON DELETE SET NULL
      NOT VALID;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'employee_advances'
      AND c.conname = 'employee_advances_reviewed_by_user_fk'
      AND NOT c.convalidated
  ) THEN
    ALTER TABLE public.employee_advances
      VALIDATE CONSTRAINT employee_advances_reviewed_by_user_fk;
  END IF;
END;
$$;

-- Based on migration 068_link_tickets_to_session with status finalizada and executor_employee_id commission override.
CREATE OR REPLACE FUNCTION public.close_cashier_ticket(
  p_ticket_id uuid,
  p_salon_id  uuid,
  p_user_id   uuid,
  p_payments  jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket_id           uuid;
  v_customer_id         uuid;
  v_total_amount        integer;
  v_is_paid             boolean;
  v_sum                 integer;
  v_primary_method      text;
  v_closed_at           timestamptz;
  v_items_count         integer;
  v_payments_json       jsonb;
  v_response            jsonb;
  v_has_invalid_amount  boolean;
  v_session_id          uuid;
BEGIN
  SELECT ct.id, ct.customer_id, ct.total_amount, ct.is_paid
  INTO v_ticket_id, v_customer_id, v_total_amount, v_is_paid
  FROM public.cashier_tickets ct
  WHERE ct.id = p_ticket_id
    AND ct.salon_id = p_salon_id
    AND ct.deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF v_is_paid THEN
    RETURN jsonb_build_object('status', 'already_closed');
  END IF;

  IF v_total_amount <= 0 THEN
    RETURN jsonb_build_object('status', 'invalid_amount');
  END IF;

  IF p_payments IS NULL
     OR jsonb_typeof(p_payments) <> 'array'
     OR jsonb_array_length(p_payments) = 0 THEN
    RETURN jsonb_build_object('status', 'invalid_amount');
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_payments) AS p(payment)
    WHERE COALESCE((p.payment->>'amount')::integer, 0) <= 0
  )
  INTO v_has_invalid_amount;

  IF v_has_invalid_amount THEN
    RETURN jsonb_build_object('status', 'invalid_amount');
  END IF;

  SELECT COALESCE(SUM((p.payment->>'amount')::integer), 0)
  INTO v_sum
  FROM jsonb_array_elements(p_payments) AS p(payment);

  IF v_sum <> v_total_amount THEN
    RETURN jsonb_build_object(
      'status', 'amount_mismatch',
      'expected', v_total_amount,
      'got', v_sum
    );
  END IF;

  -- Busca a sessão de caixa aberta para o salão hoje
  SELECT id INTO v_session_id
  FROM public.cashier_day_sessions
  WHERE salon_id = p_salon_id
    AND business_date = CURRENT_DATE
    AND closed_at IS NULL
  LIMIT 1;

  SELECT p.payment->>'method'
  INTO v_primary_method
  FROM jsonb_array_elements(p_payments) WITH ORDINALITY AS p(payment, ord)
  ORDER BY (p.payment->>'amount')::integer DESC, p.ord ASC
  LIMIT 1;

  UPDATE public.cashier_tickets
  SET is_paid                = true,
      status                 = 'finalizada',
      close_time             = now(),
      payment_method         = COALESCE(v_primary_method, payment_method),
      cashier_day_session_id = v_session_id
  WHERE id = p_ticket_id
  RETURNING close_time
  INTO v_closed_at;

  INSERT INTO public.employee_commissions (
    salon_id,
    employee_id,
    cashier_ticket_id,
    cashier_ticket_item_id,
    amount,
    commission_rate_snapshot
  )
  SELECT
    cti.salon_id,
    COALESCE(cti.executor_employee_id, cti.employee_id),
    p_ticket_id,
    cti.id,
    ROUND((COALESCE(cti.price, 0)::numeric * COALESCE(s.commission_rate, 0)::numeric / 100.0))::integer,
    COALESCE(s.commission_rate, 0)::numeric(5,2)
  FROM public.cashier_ticket_items cti
  LEFT JOIN public.services s ON s.id = cti.service_id
  WHERE cti.cashier_ticket_id = p_ticket_id
    AND cti.salon_id = p_salon_id
    AND cti.deleted_at IS NULL
    AND COALESCE(cti.executor_employee_id, cti.employee_id) IS NOT NULL;

  INSERT INTO public.payment_records (
    salon_id,
    cashier_ticket_id,
    payment_method,
    amount,
    paid_at,
    recorded_by
  )
  SELECT
    p_salon_id,
    p_ticket_id,
    p.payment->>'method',
    (p.payment->>'amount')::integer,
    now(),
    p_user_id
  FROM jsonb_array_elements(p_payments) AS p(payment);

  INSERT INTO public.financial_audit_log (
    salon_id,
    user_id,
    action,
    entity_type,
    entity_id,
    amount_before,
    amount_after
  )
  VALUES (
    p_salon_id,
    p_user_id,
    'cashier_ticket.close',
    'cashier_ticket',
    p_ticket_id,
    0,
    v_total_amount
  );

  SELECT COUNT(*)
  INTO v_items_count
  FROM public.cashier_ticket_items cti
  WHERE cti.cashier_ticket_id = p_ticket_id
    AND cti.deleted_at IS NULL;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'method', p.payment->>'method',
        'amount', ((p.payment->>'amount')::numeric / 100.0)
      ) ORDER BY p.ord
    ),
    '[]'::jsonb
  )
  INTO v_payments_json
  FROM jsonb_array_elements(p_payments) WITH ORDINALITY AS p(payment, ord);

  v_response := jsonb_build_object(
    'id', v_ticket_id,
    'customer_id', v_customer_id,
    'total_amount', (v_total_amount::numeric / 100.0),
    'payments', v_payments_json,
    'is_paid', true,
    'closed_at', to_char(v_closed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'receipt', jsonb_build_object(
      'number', v_ticket_id,
      'total', (v_total_amount::numeric / 100.0),
      'items', v_items_count,
      'timestamp', to_char(v_closed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'payments', v_payments_json
    )
  );

  RETURN jsonb_build_object('status', 'ok', 'data', v_response);
END;
$$;

REVOKE ALL ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) FROM public;
REVOKE ALL ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) TO service_role;
