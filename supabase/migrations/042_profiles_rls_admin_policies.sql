-- Permite admin ler todos os perfis do seu salon (além da policy "read own" já existente)
DROP POLICY IF EXISTS "profiles: admin read salon" ON public.profiles;
CREATE POLICY "profiles: admin read salon"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid()
        AND role = 'admin'
        AND is_active = true
    )
  );

-- Permite admin atualizar role e is_active dos perfis do seu salon
DROP POLICY IF EXISTS "profiles: admin update salon" ON public.profiles;
CREATE POLICY "profiles: admin update salon"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid()
        AND role = 'admin'
        AND is_active = true
    )
  )
  WITH CHECK (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid()
        AND role = 'admin'
        AND is_active = true
    )
  );
