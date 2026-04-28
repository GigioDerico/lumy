-- supabase/migrations/056_adapt_payment_records_pagamentos.sql

-- ============================================================
-- 1. Tornar cashier_ticket_id nullable (pagamentos avulsos)
-- ============================================================
ALTER TABLE public.payment_records
  ALTER COLUMN cashier_ticket_id DROP NOT NULL;

-- ============================================================
-- 2. Adicionar coluna status
-- ============================================================
ALTER TABLE public.payment_records
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'aprovado';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'payment_records_status_check'
      AND table_name = 'payment_records'
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE public.payment_records
      ADD CONSTRAINT payment_records_status_check
        CHECK (status IN ('aprovado', 'recusado', 'estornado'));
  END IF;
END $$;

-- ============================================================
-- 3. Adicionar coluna description
-- ============================================================
ALTER TABLE public.payment_records
  ADD COLUMN IF NOT EXISTS description text;

-- ============================================================
-- 4. Atualizar CHECK de payment_method para novos valores
--    Mantém 'Cartão' legado para compatibilidade com funções existentes
-- ============================================================
ALTER TABLE public.payment_records
  DROP CONSTRAINT IF EXISTS payment_records_payment_method_check;

ALTER TABLE public.payment_records
  ADD CONSTRAINT payment_records_payment_method_check
    CHECK (payment_method IN (
      'Dinheiro', 'PIX',
      'Cartão', 'Cartão de Crédito', 'Cartão de Débito'
    ));

-- ============================================================
-- 5. Índice composto para buscas por período e status
-- ============================================================
CREATE INDEX IF NOT EXISTS payment_records_salon_status_paid_idx
  ON public.payment_records (salon_id, status, paid_at DESC);
