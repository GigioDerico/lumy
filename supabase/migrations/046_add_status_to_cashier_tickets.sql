-- Add status column to cashier_tickets for operational command tracking
ALTER TABLE public.cashier_tickets
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'em_aberto'
  CHECK (status IN ('em_aberto', 'em_atendimento', 'aguardando_pagamento', 'finalizada', 'cancelada'));

-- Add index for efficient queries filtering by status
CREATE INDEX IF NOT EXISTS cashier_tickets_salon_status_idx
  ON public.cashier_tickets (salon_id, status)
  WHERE deleted_at IS NULL;
