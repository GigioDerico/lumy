-- RLS policies para cashier_tickets: isolamento por salon_id.
-- A tabela já tem RLS habilitado (migration 007).
-- As rotas da aplicação usam service_role (bypass RLS), mas estas policies
-- garantem que clientes autenticados via JWT não consigam cruzar salões.

DROP POLICY IF EXISTS "cashier_tickets_select_by_salon" ON public.cashier_tickets;
CREATE POLICY "cashier_tickets_select_by_salon"
  ON public.cashier_tickets
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = cashier_tickets.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "cashier_tickets_insert_by_salon" ON public.cashier_tickets;
CREATE POLICY "cashier_tickets_insert_by_salon"
  ON public.cashier_tickets
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = cashier_tickets.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "cashier_tickets_update_by_salon" ON public.cashier_tickets;
CREATE POLICY "cashier_tickets_update_by_salon"
  ON public.cashier_tickets
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = cashier_tickets.salon_id
        AND p.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = cashier_tickets.salon_id
        AND p.is_active = true
    )
  );

-- cashier_ticket_items: segue o mesmo padrão via cashier_ticket_id → salon_id

DROP POLICY IF EXISTS "cashier_ticket_items_select_by_salon" ON public.cashier_ticket_items;
CREATE POLICY "cashier_ticket_items_select_by_salon"
  ON public.cashier_ticket_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.cashier_tickets ct
      JOIN public.profiles p ON p.salon_id = ct.salon_id
      WHERE ct.id = cashier_ticket_items.cashier_ticket_id
        AND p.user_id = auth.uid()
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "cashier_ticket_items_insert_by_salon" ON public.cashier_ticket_items;
CREATE POLICY "cashier_ticket_items_insert_by_salon"
  ON public.cashier_ticket_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.cashier_tickets ct
      JOIN public.profiles p ON p.salon_id = ct.salon_id
      WHERE ct.id = cashier_ticket_items.cashier_ticket_id
        AND p.user_id = auth.uid()
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "cashier_ticket_items_update_by_salon" ON public.cashier_ticket_items;
CREATE POLICY "cashier_ticket_items_update_by_salon"
  ON public.cashier_ticket_items
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.cashier_tickets ct
      JOIN public.profiles p ON p.salon_id = ct.salon_id
      WHERE ct.id = cashier_ticket_items.cashier_ticket_id
        AND p.user_id = auth.uid()
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "cashier_ticket_items_delete_by_salon" ON public.cashier_ticket_items;
CREATE POLICY "cashier_ticket_items_delete_by_salon"
  ON public.cashier_ticket_items
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.cashier_tickets ct
      JOIN public.profiles p ON p.salon_id = ct.salon_id
      WHERE ct.id = cashier_ticket_items.cashier_ticket_id
        AND p.user_id = auth.uid()
        AND p.is_active = true
    )
  );
