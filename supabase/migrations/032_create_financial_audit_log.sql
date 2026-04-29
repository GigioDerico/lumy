CREATE TABLE IF NOT EXISTS public.financial_audit_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id      uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL,
  action        text NOT NULL,
  entity_type   text NOT NULL,
  entity_id     uuid NOT NULL,
  amount_before integer,
  amount_after  integer,
  created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.financial_audit_log ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS financial_audit_log_salon_idx
  ON public.financial_audit_log (salon_id, created_at DESC);
