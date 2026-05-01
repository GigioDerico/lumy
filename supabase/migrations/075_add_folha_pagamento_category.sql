ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS expenses_category_check;

ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_category_check
  CHECK (category IN ('Despesa Fixa', 'Estoque', 'Marketing', 'Manutenção', 'Serviços', 'Folha de Pagamento'));
