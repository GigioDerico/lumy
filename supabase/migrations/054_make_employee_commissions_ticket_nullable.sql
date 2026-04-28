-- Permite inserir comissões negativas (desconto de vale) sem vínculo com comanda
ALTER TABLE public.employee_commissions
  ALTER COLUMN cashier_ticket_id DROP NOT NULL,
  ALTER COLUMN cashier_ticket_item_id DROP NOT NULL;
