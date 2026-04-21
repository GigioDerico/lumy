-- Adiciona customer_id e open_time à tabela cashier_tickets (stub criado em 007).

ALTER TABLE public.cashier_tickets
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.customers(id),
  ADD COLUMN IF NOT EXISTS open_time   timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS cashier_tickets_salon_open_idx
  ON public.cashier_tickets (salon_id, open_time DESC)
  WHERE is_paid = false AND deleted_at IS NULL;
