-- get_comandas_board: adiciona kpi `faturamentoTotal`, somando TODAS as comandas
-- do período (em_aberto + em_atendimento + finalizada), excluindo apenas canceladas.
-- O `faturamento` existente continua sendo só das finalizadas (usado na página de
-- Comandas como "Receita Total" com delta vs. período anterior). O dashboard de
-- visão geral usa `faturamentoTotal` no card "Receita das Comandas".
CREATE OR REPLACE FUNCTION public.get_comandas_board(p_salon_id uuid, p_start_date timestamp with time zone, p_end_date timestamp with time zone, p_employee_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_period_length interval;
  v_prev_start    timestamptz;
  v_prev_end      timestamptz;
  v_result        jsonb;
BEGIN
  -- Calcular período anterior equivalente para delta de faturamento
  v_period_length := p_end_date - p_start_date;
  v_prev_start    := p_start_date - v_period_length;
  v_prev_end      := p_start_date;

  WITH
  -- Filtrar comandas do período excluindo canceladas e deletadas
  period_tickets AS (
    SELECT
      ct.id,
      ct.public_id,
      ct.customer_id,
      ct.appointment_id,
      ct.status,
      ct.open_time,
      ct.total_amount,
      a.start_time AS scheduled_time,
      cu.name      AS customer_name
    FROM public.cashier_tickets ct
    LEFT JOIN public.appointments a  ON a.id = ct.appointment_id
    LEFT JOIN public.customers    cu ON cu.id = ct.customer_id
    WHERE ct.salon_id   = p_salon_id
      AND ct.deleted_at IS NULL
      AND ct.status     NOT IN ('cancelada')
      AND ct.open_time  >= p_start_date
      AND ct.open_time  <  p_end_date
  ),

  -- Aplicar filtro por profissional (via itens da comanda) quando solicitado
  filtered_tickets AS (
    SELECT DISTINCT pt.*
    FROM period_tickets pt
    WHERE p_employee_id IS NULL
       OR EXISTS (
            SELECT 1
            FROM public.cashier_ticket_items cti
            JOIN public.employees e ON e.id = cti.employee_id
            WHERE cti.cashier_ticket_id = pt.id
              AND e.user_id = p_employee_id
          )
  ),

  -- Agregar serviços e profissional por comanda
  ticket_details AS (
    SELECT
      ft.id,
      ft.public_id,
      ft.customer_id,
      ft.customer_name,
      ft.appointment_id,
      ft.scheduled_time,
      ft.open_time,
      ft.status,
      COALESCE(ft.total_amount, 0) AS total_amount,
      COALESCE(
        jsonb_agg(DISTINCT s.name) FILTER (WHERE s.name IS NOT NULL),
        '[]'::jsonb
      ) AS services,
      MAX(e.name) AS professional_name
    FROM filtered_tickets ft
    LEFT JOIN public.cashier_ticket_items cti ON cti.cashier_ticket_id = ft.id
    LEFT JOIN public.services             s   ON s.id = cti.service_id
    LEFT JOIN public.employees            e   ON e.id = cti.employee_id
    GROUP BY ft.id, ft.public_id, ft.customer_id, ft.customer_name,
             ft.appointment_id, ft.scheduled_time, ft.open_time,
             ft.status, ft.total_amount
  ),

  -- KPIs do período atual
  kpis AS (
    SELECT
      COUNT(*) FILTER (WHERE status = 'em_aberto')       AS abertas,
      COUNT(*) FILTER (WHERE status = 'em_atendimento')  AS em_atendimento,
      COUNT(*) FILTER (WHERE status = 'finalizada')      AS fechadas,
      COALESCE(SUM(total_amount) FILTER (WHERE status = 'finalizada'), 0) AS faturamento,
      -- Receita de todas as comandas do período (abertas + em atendimento + finalizadas)
      COALESCE(SUM(total_amount), 0) AS faturamento_total
    FROM filtered_tickets
  ),

  -- Faturamento do período anterior (para delta %)
  prev_kpis AS (
    SELECT
      COALESCE(SUM(ct.total_amount) FILTER (WHERE ct.status = 'finalizada'), 0) AS faturamento_anterior
    FROM public.cashier_tickets ct
    WHERE ct.salon_id   = p_salon_id
      AND ct.deleted_at IS NULL
      AND ct.status     = 'finalizada'
      AND ct.open_time  >= v_prev_start
      AND ct.open_time  <  v_prev_end
      AND (
        p_employee_id IS NULL
        OR EXISTS (
             SELECT 1
             FROM public.cashier_ticket_items cti
             JOIN public.employees e ON e.id = cti.employee_id
             WHERE cti.cashier_ticket_id = ct.id
               AND e.user_id = p_employee_id
           )
      )
  )

  SELECT jsonb_build_object(
    'kpis', jsonb_build_object(
      'abertas',             k.abertas,
      'emAtendimento',       k.em_atendimento,
      'fechadas',            k.fechadas,
      'faturamento',         k.faturamento,
      'faturamentoTotal',    k.faturamento_total,
      'faturamentoAnterior', p.faturamento_anterior
    ),
    'board', jsonb_build_object(
      'abertas', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id',              td.id,
          'publicId',        td.public_id,
          'customerId',      td.customer_id,
          'customerName',    td.customer_name,
          'appointmentId',   td.appointment_id,
          'scheduledTime',   td.scheduled_time,
          'openTime',        td.open_time,
          'status',          td.status,
          'services',        td.services,
          'professionalName',td.professional_name,
          'totalAmount',     td.total_amount
        ) ORDER BY td.open_time ASC)
        FROM ticket_details td WHERE td.status = 'em_aberto'
      ), '[]'::jsonb),
      'emAtendimento', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id',              td.id,
          'publicId',        td.public_id,
          'customerId',      td.customer_id,
          'customerName',    td.customer_name,
          'appointmentId',   td.appointment_id,
          'scheduledTime',   td.scheduled_time,
          'openTime',        td.open_time,
          'status',          td.status,
          'services',        td.services,
          'professionalName',td.professional_name,
          'totalAmount',     td.total_amount
        ) ORDER BY td.open_time ASC)
        FROM ticket_details td WHERE td.status = 'em_atendimento'
      ), '[]'::jsonb),
      'fechadas', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id',              td.id,
          'publicId',        td.public_id,
          'customerId',      td.customer_id,
          'customerName',    td.customer_name,
          'appointmentId',   td.appointment_id,
          'scheduledTime',   td.scheduled_time,
          'openTime',        td.open_time,
          'status',          td.status,
          'services',        td.services,
          'professionalName',td.professional_name,
          'totalAmount',     td.total_amount
        ) ORDER BY td.open_time DESC)
        FROM ticket_details td WHERE td.status = 'finalizada'
      ), '[]'::jsonb)
    )
  )
  INTO v_result
  FROM kpis k, prev_kpis p;

  RETURN v_result;
END;
$function$;
