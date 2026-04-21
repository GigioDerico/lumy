-- Tabela stub para cashier_tickets (features #9–13).
-- Criada aqui para que get_dashboard_metrics possa executar sem erros
-- enquanto o módulo de caixa não é implementado.

CREATE TABLE IF NOT EXISTS public.cashier_tickets (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id         uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  appointment_id   uuid REFERENCES public.appointments(id),
  total_amount     integer NOT NULL DEFAULT 0, -- centavos
  payment_method   text NOT NULL DEFAULT 'dinheiro',
  is_paid          boolean NOT NULL DEFAULT false,
  close_time       timestamptz,
  deleted_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cashier_tickets_salon_idx
  ON public.cashier_tickets (salon_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.cashier_tickets ENABLE ROW LEVEL SECURITY;
