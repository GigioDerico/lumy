# Tasks: Listar Clientes

**Input**: Design documents from `specs/007-list-customers/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

**Organization**: Tarefas agrupadas por user story para implementação e teste independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story a que a tarefa pertence (US1)

---

## Phase 1: Setup (Banco de dados + estrutura)

**Purpose**: Aplicar migrations e criar diretórios da feature

- [x] T001 Criar migration `supabase/migrations/011_update_customers_add_crm_fields.sql` (ALTER TABLE customers: ADD COLUMN IF NOT EXISTS email text, ADD COLUMN IF NOT EXISTS preferences jsonb; criar índice `customers_email_idx ON customers(salon_id, email) WHERE deleted_at IS NULL`)
- [x] T002 Criar migration `supabase/migrations/012_create_get_customers_list.sql` com função PL/pgSQL `get_customers_list(p_salon_id uuid, p_search text, p_limit integer, p_offset integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER` — body completo em data-model.md; retorna `{ customers: [...], total_count: N }` com agregações COUNT/MAX/SUM FILTER
- [x] T003 Aplicar migrations ao banco remoto via `supabase db push --linked`
- [x] T004 Criar diretórios `features/customers/hooks/`, `features/customers/components/`, e `app/api/customers/`

---

## Phase 2: Foundational (Tipos TypeScript compartilhados)

**Purpose**: Definir tipos TypeScript que a user story depende

**⚠️ CRÍTICO**: Implementação não pode começar sem este phase

- [x] T005 Criar `features/customers/types.ts` com: `CustomerPreferences` (`favorite_services?: number[]`, `notes?: string | null`), `Customer` (`id`, `name`, `email | null`, `phone | null`, `preferences: CustomerPreferences | null`, `created_at`, `total_appointments`, `total_spent` em reais, `last_appointment: string | null`), `CustomersResponse` (`page`, `limit`, `total`, `pages`, `customers`), `CustomersFilters` (`page?: number`, `limit?: number`, `search?: string`)

**Checkpoint**: Tipos prontos — implementação da user story pode começar

---

## Phase 3: User Story 1 — Listar e Buscar Clientes (Priority: P1) 🎯 MVP

**Goal**: Endpoint autenticado retorna lista paginada de clientes do salão com busca full-text e métricas; página `/clientes` criada do zero com search debounced e paginação

**Independent Test**: `curl "http://localhost:3001/api/customers?page=1&limit=5" -H "Cookie: <session>"` → `{ page: 1, limit: 5, total: N, pages: M, customers: [...] }` com todos os campos incluindo `total_appointments`, `total_spent`, `last_appointment`

### Implementação US1

- [x] T006 [US1] Criar `app/api/customers/route.ts` — GET handler: verifica sessão (401), verifica role `admin` ou `receptionist` (403), valida query params com Zod (`page: z.coerce.number().int().min(1).default(1)`, `limit: z.coerce.number().int().min(1).max(100).default(20)`, `search: z.string().default("")`) → 400 para params inválidos; busca `salon_id` do perfil via `adminClient.from('profiles')`; chama `adminClient.rpc('get_customers_list', { p_salon_id: salonId, p_search: search, p_limit: limit, p_offset: (page-1)*limit })`; parseia resultado JSONB; mapeia `total_spent / 100`; retorna `{ page, limit, total, pages: Math.ceil(total/limit), customers }`; try/catch → 500
- [x] T007 [P] [US1] Criar `features/customers/hooks/use-debounce.ts` — hook genérico `useDebounce<T>(value: T, delay: number): T` usando `useState` + `useEffect` com timer de `delay` ms
- [x] T008 [P] [US1] Criar `features/customers/hooks/use-customers.ts` — `useCustomers(filters?: CustomersFilters)` com `useQuery({ queryKey: ['customers', filters], staleTime: 30_000 })`, fetch para `/api/customers` com URLSearchParams dos filtros, throws nomeados para 401/403/outros
- [x] T009 [US1] Criar `features/customers/components/customers-list.tsx` — Client Component com: state local `search` (string) + `page` (number, padrão 1); `debouncedSearch = useDebounce(search, 300)`; `useCustomers({ page, limit: 20, search: debouncedSearch })`; loading (3x `Skeleton h-16 rounded-xl`); error (banner + botão "Tentar novamente"); empty (`border-2 border-dashed border-border/50 bg-muted/20`, ícone `Users` em círculo `bg-muted rounded-full size-10`, texto "Nenhum cliente cadastrado"); header com `Input` (ícone `Search`) e contador badge `bg-primary/10 text-primary`; lista (`rounded-2xl border border-border/60 bg-card shadow-sm`); cada linha: avatar placeholder (iniciais, `size-9 rounded-full bg-muted`), nome (`text-sm font-semibold`), email+phone (`text-xs text-muted-foreground`), `CircleDollarSign` + total gasto (`text-sm font-semibold tabular-nums`), badge `N atendimentos` (`bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold`), `last_appointment` formatado `text-xs text-muted-foreground`; paginação: botões "Anterior"/"Próximo" desabilitados quando fora dos limites + contador "Página X de Y"; tokens Lumy do quickstart.md
- [x] T010 [US1] Criar `app/(dashboard)/clientes/page.tsx` — Server Component; importar `CustomersList` de `@/features/customers`; renderizar `<section className="mx-auto flex w-full max-w-6xl flex-col gap-6">` com `<header>` (h1 "Clientes", p "Gerencie a base de clientes do salão.") e `<CustomersList />`

**Checkpoint**: US1 completa — lista paginada com busca visível na página /clientes

---

## Phase 4: Polish & Exports

**Purpose**: Exportações públicas e validação final

- [x] T011 Criar `features/customers/index.ts` — exportar `CustomersList`, `useCustomers`, `useDebounce`, e todos os tipos de `types.ts`
- [x] T012 [P] Verificar `curl -s http://localhost:3001/api/customers | jq .` retorna 401 (sem auth)
- [x] T013 [P] Executar `tsc --noEmit` no projeto para confirmar zero erros TypeScript

---

## Dependencies & Execution Order

### Dependências de Phase

- **Setup (Phase 1)**: Sem dependências — começa imediatamente; T003 depende de T001 e T002
- **Foundational (Phase 2)**: Depende do Phase 1 completo
- **US1 (Phase 3)**: Depende do Phase 2; T006 deve ser criado antes de T008 (que faz fetch para ele); T007 e T008 [P] podem rodar em paralelo; T009 depende de T007 e T008; T010 depende de T009
- **Polish (Phase 4)**: Depende de US1 completo

### Oportunidades de Paralelismo

- T001 e T002 (migrations SQL) podem ser criados em paralelo
- T007 e T008 em US1 podem rodar em paralelo (arquivos diferentes)
- T012 e T013 no Polish podem rodar em paralelo

---

## Parallel Example: User Story 1

```bash
# Após T006 (route.ts) estar criado, lançar em paralelo:
Task: "T007 — Criar features/customers/hooks/use-debounce.ts"
Task: "T008 — Criar features/customers/hooks/use-customers.ts"

# Após T007 e T008:
Task: "T009 — Criar features/customers/components/customers-list.tsx"

# Após T009:
Task: "T010 — Criar app/(dashboard)/clientes/page.tsx"
```

---

## Implementation Strategy

### MVP (User Story 1 — única)

1. Phase 1: Migrations + diretórios (T001+T002 em paralelo → T003 → T004)
2. Phase 2: Tipos TypeScript (T005)
3. Phase 3: Route Handler (T006) → Hook+Debounce em paralelo (T007+T008) → Component (T009) → Page (T010)
4. **PARAR E VALIDAR**: Testar lista de clientes em http://localhost:3001/clientes
5. Phase 4: Polish (T011, T012+T013 em paralelo)

---

## Notes

- [P] = arquivos diferentes, sem dependências entre si
- T003 (migrations) deve ser aplicado antes de qualquer implementação que use as tabelas/RPC
- Route Handler usa `createServerClient()` para auth e `createServiceRoleClient()` para RPC — padrão de `features/appointments/` e `features/commands/`
- RPC `get_customers_list` retorna JSONB; fazer cast `data as unknown as { customers: RawCustomer[]; total_count: number }` no Route Handler
- `total_spent` vem em centavos da RPC → dividir por 100 no Route Handler
- `preferences` pode ser `null` — tratar com `row.preferences ?? null`
- Horário `last_appointment` deve ser exibido no fuso `America/Sao_Paulo` no componente
- Verificar `node_modules/next/dist/docs/` antes de escrever o Route Handler (AGENTS.md)
