# Admin — Planos & Criação de Empresas

**Data:** 2026-05-27
**Escopo:** Dividir painel admin em abas Empresas | Planos; adicionar criação de empresa com usuário admin; vincular empresa a plano (seed fixo).

## Contexto

O painel admin MVP (spec `2026-05-26-admin-dashboard-mvp-design.md`) entregou lista de empresas e toggle de módulos. Esta fase adiciona:

1. Tabs **Empresas** | **Planos** no layout
2. Formulário de criação de empresa (salon + auth user + role=admin)
3. Tabela `plans` com seed fixo (Basic/Pro/Enterprise) e `plan_modules`
4. Atribuição de plano a empresa — plano define base de módulos; toggles individuais sobrescrevem

## Não-objetivos

- CRUD de planos via UI (planos criados via seed/migração)
- Billing / preços
- Edição de nome de empresa
- Convite por magic link (usa senha temporária)

## Schema DB

### Tabela `plans`

```sql
create table public.plans (
  id         text primary key,
  name       text not null,
  sort_order integer not null default 0
);

insert into public.plans (id, name, sort_order) values
  ('basic',      'Básico',     1),
  ('pro',        'Pro',        2),
  ('enterprise', 'Enterprise', 3);
```

### Tabela `plan_modules`

```sql
create table public.plan_modules (
  plan_id    text references public.plans(id) on delete cascade,
  module_key text references public.modules(key) on delete cascade,
  primary key (plan_id, module_key)
);
```

Seed de módulos por plano:

| Plano | Módulos |
|---|---|
| `basic` | Todos os `is_core = true` |
| `pro` | Core + `pagamentos`, `clientes`, `funcionarios`, `servicos`, `despesas`, `fluxo-caixa` |
| `enterprise` | Todos os módulos |

### Coluna `salons.plan_id`

```sql
alter table public.salons
  add column plan_id text references public.plans(id);
```

`null` = sem plano atribuído (backward compatible — empresas existentes continuam com toggles individuais).

### RLS

```sql
-- plans: leitura pública autenticada; escrita somente platform admin
alter table public.plans enable row level security;
create policy "plans: read authenticated"
  on public.plans for select to authenticated using (true);
create policy "plans: write platform admin"
  on public.plans for all to authenticated
  using (exists (select 1 from public.profiles
                 where user_id = auth.uid() and is_platform_admin = true))
  with check (exists (select 1 from public.profiles
                      where user_id = auth.uid() and is_platform_admin = true));

-- plan_modules: mesmas políticas
alter table public.plan_modules enable row level security;
create policy "plan_modules: read authenticated"
  on public.plan_modules for select to authenticated using (true);
create policy "plan_modules: write platform admin"
  on public.plan_modules for all to authenticated
  using (exists (select 1 from public.profiles
                 where user_id = auth.uid() and is_platform_admin = true))
  with check (exists (select 1 from public.profiles
                      where user_id = auth.uid() and is_platform_admin = true));
```

### `is_module_enabled` atualizada

```sql
create or replace function public.is_module_enabled(p_salon_id uuid, p_module_key text)
returns boolean language sql stable as $$
  select case
    -- core: sempre habilitado
    when exists (select 1 from public.modules where key = p_module_key and is_core = true)
      then true
    -- override individual explícito tem precedência
    when exists (select 1 from public.salon_modules
                 where salon_id = p_salon_id and module_key = p_module_key)
      then (select enabled from public.salon_modules
            where salon_id = p_salon_id and module_key = p_module_key)
    -- plano atribuído
    when exists (select 1 from public.salons s
                 join public.plan_modules pm on pm.plan_id = s.plan_id
                 where s.id = p_salon_id and pm.module_key = p_module_key)
      then true
    -- default: habilitado (backward compat)
    else true
  end;
$$;
```

## Rotas & Arquitetura

```
/admin                     → redirect('/admin/empresas')
/admin/empresas            → lista de empresas (SalonTable existente + coluna Plano + botão Nova)
/admin/empresas/nova       → formulário de criação
/admin/empresas/[id]       → detalhe existente + seletor de plano no header
/admin/planos              → lista de planos seed com contagem de módulos e empresas
```

## UI

### Layout — tabs

`app/admin/layout.tsx` adiciona `<AdminTabs />` (Client Component, usa `usePathname`):

```tsx
const tabs = [
  { label: 'Empresas', href: '/admin/empresas' },
  { label: 'Planos',   href: '/admin/planos'   },
]
// active: pathname.startsWith(tab.href)
```

### `/admin/empresas` — lista

- `SalonTable` mantida; ganha coluna **Plano** (badge com nome do plano ou "—")
- Header: título + contador + botão "Nova empresa" → `/admin/empresas/nova`
- Mobile: tabela vira cards (regra de responsividade Lumy)

### `/admin/empresas/nova` — formulário

Campos:
- Nome do salão (required)
- E-mail do admin (required, tipo email)
- Plano (select: Básico / Pro / Enterprise / Nenhum)

Server action `createSalonWithAdmin`:
1. `supabase.auth.admin.createUser({ email, password: generateTempPassword(), email_confirm: true })` — usa service_role
2. `INSERT INTO salons (name, plan_id)`
3. `INSERT INTO profiles (user_id, salon_id, role)` com `role = 'admin'`
4. Em caso de falha no INSERT: `supabase.auth.admin.deleteUser(userId)` para evitar usuário órfão
5. Retorna `{ success: true, tempPassword }` — renderizado once na tela de confirmação

`generateTempPassword()`: 16 chars, letras + números + símbolo, gerado em server (não salvo).

### `/admin/empresas/[id]` — detalhe

Header ganha:

```
Plano atual: Pro  [alterar ▾]
```

Select inline com os 4 valores (planos + "Nenhum"). Ao alterar → server action `updateSalonPlan` → `UPDATE salons SET plan_id = ? WHERE id = ?` → revalidatePath → toast.

### `/admin/planos` — lista de planos

Tabela read-only:

| Plano | Módulos incluídos | Empresas |
|---|---|---|
| Básico | 6 | 3 |
| Pro | 12 | 7 |
| Enterprise | 14 | 2 |

Clique na linha expande lista de módulos do plano.

Sem botões de criar/editar/excluir.

## Fluxo de dados

```
Criar empresa:
  POST /admin/empresas/nova
    → auth.admin.createUser
    → INSERT salons
    → INSERT profiles
    → redirect /admin/empresas/nova/sucesso?pass=<temp>   (ou render inline)

Atribuir plano:
  PATCH /admin/empresas/[id]
    → UPDATE salons SET plan_id
    → revalidatePath
    → toast

is_module_enabled (leitura nos dashboards):
  core? → true
  override em salon_modules? → usa override
  módulo no plano da empresa? → true
  default → true
```

## Tratamento de erros

| Cenário | Resposta |
|---|---|
| E-mail já existe no Auth | `{ error: 'email_taken' }` → mensagem no formulário |
| INSERT salons falha após criar auth user | `auth.admin.deleteUser` rollback; toast genérico |
| `plan_id` inválido | FK constraint rejeita; toast "Erro ao atribuir plano" |
| Senha temporária perdida | Sem recuperação; admin usa reset de senha pelo Supabase |

## Responsividade (Lumy Rule)

- Tabs: full-width mobile, inline desktop
- Tabela de empresas: cards em mobile (320px), tabela a partir de 768px
- Formulário nova empresa: single-column mobile, two-column desktop para nome+email
- Touch targets ≥ 44×44px em todos os controles interativos

## Testes

- **Migração:** seed cria 3 planos e `plan_modules`; rerunnable
- **RLS:** usuário comum não consegue SELECT em `plans` de outro salão — não se aplica (plans são públicos para autenticados); não consegue UPDATE em `salons.plan_id`
- **`is_module_enabled`:** empresa com plano Basic não tem módulo `pagamentos` habilitado (sem override); empresa com plano Basic e override `pagamentos=true` em `salon_modules` tem módulo habilitado
- **Criar empresa:** auth user criado + profile vinculado; se INSERT salons falha → auth user removido
- **Senha temporária:** nunca persiste em banco

## Dependências

- Spec anterior: `2026-05-26-admin-dashboard-mvp-design.md` (tabelas `modules`, `salon_modules`, `profiles.is_platform_admin`)
- `supabase.auth.admin.*` requer service_role key (disponível em server actions via env)
