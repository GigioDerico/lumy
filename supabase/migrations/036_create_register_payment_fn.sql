DROP FUNCTION IF EXISTS public.register_cashier_payment(integer, uuid, uuid, text, integer);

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
      cti.employee_id,
      v_ticket_id,
      cti.id,
      ROUND((COALESCE(cti.price, 0)::numeric * COALESCE(s.commission_rate, 0)::numeric / 100.0))::integer,
      COALESCE(s.commission_rate, 0)::numeric(5,2)
    FROM public.cashier_ticket_items cti
    LEFT JOIN public.services s ON s.id = cti.service_id
    WHERE cti.cashier_ticket_id = v_ticket_id
      AND cti.salon_id = p_salon_id
      AND cti.deleted_at IS NULL
      AND cti.employee_id IS NOT NULL;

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
