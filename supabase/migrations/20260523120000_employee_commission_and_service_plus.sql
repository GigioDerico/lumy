-- supabase/migrations/20260523120000_employee_commission_and_service_plus.sql

-- 1. Add commission_rate to employees
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS commission_rate numeric(5,2) NOT NULL DEFAULT 0;

ALTER TABLE public.employees
  ADD CONSTRAINT employees_commission_rate_check
  CHECK (commission_rate >= 0 AND commission_rate <= 100);

-- 2. Rename services.commission_rate -> commission_plus
ALTER TABLE public.services
  RENAME COLUMN commission_rate TO commission_plus;

ALTER TABLE public.services
  ADD CONSTRAINT services_commission_plus_check
  CHECK (commission_plus >= 0 AND commission_plus <= 100);

-- 3. Update get_services_list RPC to return commission_plus
CREATE OR REPLACE FUNCTION public.get_services_list(
  p_salon_id uuid,
  p_category_id integer,
  p_search text,
  p_limit integer,
  p_offset integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_search text := CASE
    WHEN p_search IS NULL OR btrim(p_search) = '' THEN NULL
    ELSE '%' || btrim(p_search) || '%'
  END;
  v_total bigint;
  v_rows jsonb;
BEGIN
  SELECT COUNT(*)
    INTO v_total
    FROM public.services s
    LEFT JOIN public.categories c
      ON c.id = s.category_id
     AND c.deleted_at IS NULL
   WHERE s.salon_id = p_salon_id
     AND s.deleted_at IS NULL
     AND (p_category_id IS NULL OR c.id = p_category_id)
     AND (
       v_search IS NULL
       OR s.name ILIKE v_search
       OR COALESCE(s.description, '') ILIKE v_search
     );

  SELECT jsonb_agg(row_data ORDER BY created_at_sort DESC)
    INTO v_rows
    FROM (
      SELECT
        s.created_at AS created_at_sort,
        jsonb_build_object(
          'id', s.public_id,
          'name', s.name,
          'description', s.description,
          'price', ROUND((s.price::numeric / 100), 2),
          'duration_minutes', s.duration_minutes,
          'commission_plus', s.commission_plus,
          'category', CASE
            WHEN c.id IS NULL THEN NULL
            ELSE jsonb_build_object(
              'id', c.id,
              'name', c.name
            )
          END,
          'active', s.active,
          'created_at', to_char(
            s.created_at AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS"Z"'
          )
        ) AS row_data
      FROM public.services s
      LEFT JOIN public.categories c
        ON c.id = s.category_id
       AND c.deleted_at IS NULL
      WHERE s.salon_id = p_salon_id
        AND s.deleted_at IS NULL
        AND (p_category_id IS NULL OR c.id = p_category_id)
        AND (
          v_search IS NULL
          OR s.name ILIKE v_search
          OR COALESCE(s.description, '') ILIKE v_search
        )
      ORDER BY s.created_at DESC
      LIMIT p_limit
      OFFSET p_offset
    ) src;

  RETURN jsonb_build_object(
    'services', COALESCE(v_rows, '[]'::jsonb),
    'total_count', v_total
  );
END;
$$;

-- 4. Update close_cashier_ticket: JOIN employees, use sum of rates
-- Based on latest version from 20260501000100_mobile_pwa_executor_status_followup.sql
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
    ROUND((COALESCE(cti.price, 0)::numeric * (COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0)) / 100.0))::integer,
    (COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0))::numeric(5,2)
  FROM public.cashier_ticket_items cti
  LEFT JOIN public.services s ON s.id = cti.service_id
  LEFT JOIN public.employees e ON e.id = COALESCE(cti.executor_employee_id, cti.employee_id)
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

-- 5. Update register_cashier_payment: JOIN employees, use sum of rates
-- Based on latest version from 050_fix_close_and_register_payment_set_status_finalizada.sql
CREATE OR REPLACE FUNCTION public.register_cashier_payment(
  p_ticket_public_id integer,
  p_salon_id uuid,
  p_user_id uuid,
  p_payment_method text,
  p_amount integer
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket_id uuid;
  v_ticket_public_id integer;
  v_total_amount integer;
  v_is_paid boolean;
  v_total_paid_before integer;
  v_total_paid_after integer;
  v_payment_public_id integer;
  v_payment_paid_at timestamptz;
  v_closed_at timestamptz;
BEGIN
  SELECT ct.id, ct.public_id, ct.total_amount, ct.is_paid
  INTO v_ticket_id, v_ticket_public_id, v_total_amount, v_is_paid
  FROM public.cashier_tickets ct
  WHERE ct.public_id = p_ticket_public_id
    AND ct.salon_id = p_salon_id
    AND ct.deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF v_is_paid THEN
    RETURN jsonb_build_object('status', 'already_paid');
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 OR v_total_amount <= 0 THEN
    RETURN jsonb_build_object('status', 'invalid_amount');
  END IF;

  IF p_payment_method IS NULL OR p_payment_method NOT IN ('Dinheiro', 'PIX', 'Cartão') THEN
    RETURN jsonb_build_object('status', 'invalid_payment_method');
  END IF;

  SELECT COALESCE(SUM(pr.amount), 0)
  INTO v_total_paid_before
  FROM public.payment_records pr
  WHERE pr.cashier_ticket_id = v_ticket_id;

  INSERT INTO public.payment_records (
    salon_id,
    cashier_ticket_id,
    payment_method,
    amount,
    paid_at,
    recorded_by
  )
  VALUES (
    p_salon_id,
    v_ticket_id,
    p_payment_method,
    p_amount,
    now(),
    p_user_id
  )
  RETURNING public_id, paid_at
  INTO v_payment_public_id, v_payment_paid_at;

  SELECT COALESCE(SUM(pr.amount), 0)
  INTO v_total_paid_after
  FROM public.payment_records pr
  WHERE pr.cashier_ticket_id = v_ticket_id;

  IF v_total_paid_after >= v_total_amount THEN
    UPDATE public.cashier_tickets
    SET is_paid = true,
        status = 'finalizada',
        close_time = now(),
        payment_method = p_payment_method
    WHERE id = v_ticket_id
      AND is_paid = false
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
      v_ticket_id,
      cti.id,
      ROUND((COALESCE(cti.price, 0)::numeric * (COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0)) / 100.0))::integer,
      (COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0))::numeric(5,2)
    FROM public.cashier_ticket_items cti
    LEFT JOIN public.services s ON s.id = cti.service_id
    LEFT JOIN public.employees e ON e.id = COALESCE(cti.executor_employee_id, cti.employee_id)
    WHERE cti.cashier_ticket_id = v_ticket_id
      AND cti.salon_id = p_salon_id
      AND cti.deleted_at IS NULL
      AND COALESCE(cti.executor_employee_id, cti.employee_id) IS NOT NULL;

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
      v_ticket_id,
      v_total_paid_before,
      v_total_paid_after
    );
  END IF;

  RETURN jsonb_build_object(
    'status',
    'ok',
    'data',
    jsonb_build_object(
      'id', v_payment_public_id,
      'comanda_id', v_ticket_public_id,
      'payment_method', p_payment_method,
      'amount', (p_amount::numeric / 100.0),
      'paid_at', to_char(v_payment_paid_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'recorded_by', p_user_id
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_cashier_payment(integer, uuid, uuid, text, integer) FROM public;
REVOKE ALL ON FUNCTION public.register_cashier_payment(integer, uuid, uuid, text, integer) FROM anon;
REVOKE ALL ON FUNCTION public.register_cashier_payment(integer, uuid, uuid, text, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.register_cashier_payment(integer, uuid, uuid, text, integer) TO service_role;
