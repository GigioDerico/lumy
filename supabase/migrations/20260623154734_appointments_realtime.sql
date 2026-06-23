-- Peça B — notificação ao salão de novas solicitações (status Pendente).
-- Habilita realtime de appointments para a equipe (admin/recepção/profissional do salão):
--   (1) policy SELECT por salão (espelha cashier_tickets) — necessária p/ o realtime
--       entregar mudanças ao cliente autenticado (respeita RLS).
--   (2) inclui appointments na publicação supabase_realtime.
-- O acesso de escrita continua via service_role (rotas server); esta policy é só leitura.

create policy "appointments_select_by_salon" on public.appointments
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid()
      and p.salon_id = appointments.salon_id
      and p.is_active = true
  )
);

alter publication supabase_realtime add table public.appointments;
