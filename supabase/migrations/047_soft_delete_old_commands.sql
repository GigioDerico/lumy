-- Soft-delete all existing cashier_tickets to clean up old test data
UPDATE public.cashier_tickets
SET deleted_at = NOW()
WHERE deleted_at IS NULL;
