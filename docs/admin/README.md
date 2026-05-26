# Admin da Plataforma

Dashboard de super admin em `/admin`. Acesso restrito a usuários com
`profiles.is_platform_admin = true`.

## Bootstrap do primeiro super admin

Não há fluxo de UI para criar o primeiro super admin. Marque manualmente
um usuário existente:

```sql
-- No SQL editor do Supabase
update public.profiles
set is_platform_admin = true
where user_id = (
  select id from auth.users where email = 'dono@empresa.com'
);
```

O usuário precisa estar `is_active = true`. Após o update, ele consegue
acessar `/admin` no próximo carregamento.

## Operação

- `/admin` — lista de empresas com contagem de módulos ativos
- `/admin/empresas/[id]` — toggle de módulos não-core; módulos core ficam
  desabilitados na UI e bloqueados por trigger no banco

## Comportamento

- Ausência de linha em `salon_modules` = módulo habilitado (default seguro)
- Toggle desabilitado → menu some, rota retorna 404, RLS bloqueia leitura
- Mudança requer reload do usuário do salão (sem realtime no MVP)
