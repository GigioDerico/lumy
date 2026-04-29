-- Tabela stub para itens de comanda (features #9–13).

CREATE TABLE IF NOT EXISTS public.cashier_ticket_items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cashier_ticket_id uuid NOT NULL REFERENCES public.cashier_tickets(id) ON DELETE CASCADE,
  salon_id          uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  deleted_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cashier_ticket_items_ticket_idx
  ON public.cashier_ticket_items (cashier_ticket_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.cashier_ticket_items ENABLE ROW LEVEL SECURITY;
