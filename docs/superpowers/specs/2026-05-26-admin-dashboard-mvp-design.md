# Admin Dashboard MVP — Design

**Data:** 2026-05-26
**Escopo:** Dashboard do dono do SaaS (super admin) para listar empresas (`salons`) e ativar/desativar módulos por empresa. Sem planos formais, sem billing.

## Contexto

Lumy atende salões em modelo multi-tenant (tabela `salons` + `profiles.salon_id`). Hoje não existe layer de plataforma: o dono não tem onde ver todas as empresas cadastradas nem controlar quais módulos cada uma usa. Operação atual depende de SQL manual no Supabase.

MVP entrega controle visual mínimo. Planos, billing, CRUD de usuários cross-tenant e config de plataforma ficam para fases seguintes.

## Objetivos

- Super admin acessa rota protegida `/admin` e vê todas as empresas
- Super admin abre uma empresa e marca/desmarca módulos
- App respeita os módulos desabilitados: menus somem, rotas devolvem 404, RLS bloqueia
- Mudança não requer migrar nenhum dado de tenant existente (todas as empresas começam com todos os módulos habilitados)

## Não-objetivos (fase 2+)

- Planos formais (Free/Pro/Enterprise) e relação plan ↔ modules
- Integração de billing (Stripe, etc.)
- CRUD de usuários cross-tenant pelo super admin
- Configurações globais da plataforma
- Auditoria/log das ações do super admin
- Convite/criação de novas empresas pelo dashboard (continua via fluxo existente)

## Schema (banco)

### Mudança 1 — `profiles.is_platform_admin`

```sql
alter table public.profiles
  add column if not exists is_platform_admin boolean not null default false;

create index if not exists profiles_is_platform_admin_idx
  on public.profiles (is_platform_admin)
  where is_platform_admin = true;
```

Coluna ortogonal a `role`. Super admin continua vinculado a um `salon_id` (mantém compatibilidade com toda a auth atual). Bootstrap inicial: UPDATE manual marcando o(s) usuário(s) dono(s).

### Mudança 2 — tabela `modules`

```sql
create table public.modules (
  key text primary key,
  label text not null,
  description text,
  is_core boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.modules enable row level security;

create policy "modules: read all authenticated"
  on public.modules for select to authenticated using (true);

create policy "modules: write platform admin"
  on public.modules for all to authenticated
  using (exists (select 1 from public.profiles
                 where user_id = auth.uid() and is_platform_admin = true))
  with check (exists (select 1 from public.profiles
                      where user_id = auth.uid() and is_platform_admin = true));
```

Seed inicial cobre os módulos hoje existentes na navegação:

| key | label | is_core |
|-----|-------|---------|
| `agenda` | Agenda | true |
| `comandas` | Comandas | true |
| `caixa` | Caixa | true |
| `clientes` | Clientes | true |
| `servicos` | Serviços | true |
| `funcionarios` | Funcionários | true |
| `pagamentos` | Pagamentos | false |
| `pacotes` | Pacotes | false |
| `vales` | Vales | false |
| `vendas` | Vendas | false |
| `despesas` | Despesas | false |
| `fluxo-caixa` | Fluxo de Caixa | false |
| `importacao` | Importação de Dados | false |
| `relatorios` | Relatórios | false |

Núcleo (`is_core = true`) nunca pode ser desabilitado: a UI bloqueia e a constraint do banco impede.

### Mudança 3 — tabela `salon_modules`

```sql
create table public.salon_modules (
  salon_id uuid not null references public.salons (id) on delete cascade,
  module_key text not null references public.modules (key) on delete cascade,
  enabled boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now()),
  updated_by uuid references auth.users (id),
  primary key (salon_id, module_key)
);

create index salon_modules_salon_idx on public.salon_modules (salon_id);

alter table public.salon_modules enable row level security;

-- leitura: super admin OU membro do salão
create policy "salon_modules: read"
  on public.salon_modules for select to authenticated
  using (
    salon_id in (select salon_id from public.profiles where user_id = auth.uid())
    or exists (select 1 from public.profiles
               where user_id = auth.uid() and is_platform_admin = true)
  );

-- escrita: somente super admin
create policy "salon_modules: write platform admin"
  on public.salon_modules for all to authenticated
  using (exists (select 1 from public.profiles
                 where user_id = auth.uid() and is_platform_admin = true))
  with check (exists (select 1 from public.profiles
                      where user_id = auth.uid() and is_platform_admin = true));
```

Trigger impede desabilitar módulo core:

```sql
create or replace function public.guard_core_modules()
returns trigger language plpgsql as $$
begin
  if new.enabled = false and exists
    (select 1 from public.modules where key = new.module_key and is_core = true)
  then
    raise exception 'Módulo core não pode ser desabilitado: %', new.module_key;
  end if;
  return new;
end $$;

create trigger salon_modules_guard_core
  before insert or update on public.salon_modules
  for each row execute function public.guard_core_modules();
```

### Helper SQL

```sql
create or replace function public.is_module_enabled(p_salon_id uuid, p_module_key text)
returns boolean language sql stable as $$
  -- core sempre on; resto consulta override; ausência = on (default seguro)
  select case
    when exists (select 1 from public.modules where key = p_module_key and is_core = true) then true
    else coalesce(
      (select enabled from public.salon_modules
       where salon_id = p_salon_id and module_key = p_module_key),
      true
    )
  end;
$$;
```

Convenção: ausência de linha em `salon_modules` significa **habilitado**. Isso evita backfill obrigatório de todos os módulos × todas as empresas existentes.

## UI

### Rota `/admin`

Layout próprio em `app/admin/layout.tsx` que:
1. Carrega session no server
2. Verifica `profiles.is_platform_admin = true` para o `user_id`
3. Se falso → `notFound()` (não dá pista de que rota existe)

Páginas:

#### `app/admin/page.tsx` — lista de empresas
- Tabela: Nome · Criada em · Módulos ativos (`X/Y`) · ação "Gerenciar"
- Filtro por nome (busca client-side suficiente até ~500 empresas)
- Paginação simples se >100 (server-side, por enquanto cliente)

#### `app/admin/empresas/[id]/page.tsx` — detalhe + toggle
- Header: nome do salão, data de cadastro, contagem de usuários
- Lista de módulos com checkbox
  - Cores fixos `checked` + `disabled`, com badge "core"
  - Não-core: toggle livre
- Salvar = server action que faz upsert em `salon_modules`
- Toast de confirmação (componente padrão do design system)

Sem CRUD de empresa nesta fase (sem editar nome, sem deletar, sem criar).

### Gating no app de cada empresa

1. Server: helper `getEnabledModules(salonId)` chamado uma vez no layout do `(dashboard)`, retorna `Set<string>`
2. Componente `ModuleGuard` envolve item de menu: se não habilitado, não renderiza
3. Páginas das rotas opcionais (`/pacotes`, `/vales`, `/vendas`, `/despesas`, `/pagamentos`, `/fluxo-caixa`, `/importar-dados`) chamam `assertModuleEnabled('key')` no server component — se falso, `notFound()`
4. RLS já bloqueia leitura de dados desses módulos via policies existentes; o gating é UX (esconder antes de erro)

Hook cliente: `useEnabledModules()` lê de um context provider hidratado pelo layout para componentes interativos.

## Fluxo de dados

```
super admin → /admin (server) → profiles.is_platform_admin? → list salons + salon_modules
super admin → /admin/empresas/:id → toggle checkbox → server action → upsert salon_modules → revalidatePath

usuário da empresa → /(dashboard)/layout → getEnabledModules(salon_id) → context → menu condicional
usuário da empresa → /pacotes (server) → assertModuleEnabled('pacotes') → notFound se off
```

## Tratamento de erro

- Tentativa de desabilitar módulo core: server action devolve erro tipado, UI mostra toast "Módulo essencial, não pode ser desabilitado" e re-marca checkbox
- Super admin sem `is_platform_admin`: rota responde `notFound()` (404), sem mensagem
- Falha de upsert em `salon_modules`: rollback otimista no client, toast de erro
- Helper `is_module_enabled` retorna `true` em ausência → garante que tenants existentes não quebrem antes do backfill (que não é obrigatório)

## Testes

- **Migração:** seed cria 14 módulos; rerunnable
- **RLS:** usuário comum NÃO consegue UPDATE em `salon_modules` mesmo do próprio salão
- **RLS:** super admin consegue SELECT em qualquer salão
- **Trigger:** UPDATE setando `enabled=false` num core lança exceção
- **Helper:** `is_module_enabled` retorna `true` por default para combinação inexistente
- **UI:** Playwright/E2E — login super admin → /admin → toggle pacotes → logout → login usuário do salão → `/pacotes` retorna 404 e item some do menu

## Implementação — quebra sugerida

1. Migração + seed + RLS + trigger + helper (DB only, testes em SQL)
2. Server helpers (`isPlatformAdmin`, `getEnabledModules`, `assertModuleEnabled`)
3. Rotas `/admin` e `/admin/empresas/[id]` + server actions
4. Gating no `(dashboard)/layout` e nas páginas opcionais
5. E2E

PR único é viável (escopo contido). Se ficar grande, dividir em (1+2) e (3+4+5).

## Riscos / decisões abertas

- **Bootstrap do super admin** — primeiro usuário marcado via `UPDATE` manual no SQL editor do Supabase. Documentar no README do admin
- **Realtime** — não há subscription em `salon_modules` no MVP; mudança requer F5 do usuário do salão (aceitável para freq. baixa)
- **Cache** — `getEnabledModules` chamado a cada request do dashboard; aceitável pra MVP, otimizar se virar bottleneck
