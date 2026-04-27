-- Sincroniza comandas já fechadas (is_paid = true) com status='finalizada'.
-- Isso corrige comandas fechadas antes da introdução da coluna status.
UPDATE public.cashier_tickets
SET status = 'finalizada'
WHERE is_paid = true
  AND status <> 'finalizada'
  AND deleted_at IS NULL;
