# Tasks: Listar Funcionários

**Input**: Design documents from `/specs/018-list-employees/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Verificar estado atual dos arquivos e padrões antes da implementação

- [x] T001 Ler `app/api/customers/route.ts` para confirmar padrão GET (QuerySchema, RPC, role check) a ser replicado em employees
- [x] T002 [P] Ler `supabase/migrations/012_create_get_customers_list.sql` para confirmar padrão RPC PL/pgSQL a ser replicado
- [x] T003 [P] Ler `features/customers/` (types.ts, hooks/use-customers.ts, components/customers-list.tsx) para confirmar estrutura do módulo a ser espelhada

---

## Phase 2: Foundational (Migrations — Bloqueantes)

**Purpose**: As migrations DEVEM ser aplicadas antes de qualquer implementação de route handler ou RPC

- [x] T004 Criar `supabase/migrations/022_expand_employees_columns.sql` adicionando às colunas da tabela `employees`: `email text`, `phone text`, `user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL`, `public_id integer GENERATED ALWAYS AS IDENTITY`; criar unique index `employees_public_id_idx ON employees(public_id)`
- [x] T005 Criar `supabase/migrations/023_expand_cashier_ticket_items.sql` adicionando à tabela stub `cashier_ticket_items`: `employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL`, `service_id uuid REFERENCES public.services(id) ON DELETE SET NULL`, `price integer` (centavos); criar index `cti_employee_idx ON cashier_ticket_items(employee_id) WHERE deleted_at IS NULL`
- [x] T006 Criar `supabase/migrations/024_create_get_employees_list.sql` com função PL/pgSQL `get_employees_list(p_salon_id uuid, p_search text, p_limit integer, p_offset integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public`: (1) query COUNT com filtros `salon_id + deleted_at IS NULL + ILIKE em name/email/phone`; (2) query principal com LEFT JOIN em `cashier_ticket_items` (employee_id) e `services` (service_id) para `COUNT(cti.id)` como `total_services` e `COALESCE(SUM(cti.price * (s.commission_rate / 100.0)), 0)` como `total_commissions`; GROUP BY nos campos de `employees`; ORDER BY `created_at DESC` LIMIT/OFFSET; retorna `jsonb_build_object('employees', COALESCE(v_rows,'[]'::jsonb), 'total_count', v_total)`
- [x] T007 Aplicar as 3 migrations via `supabase db push` e confirmar sucesso

---

## Phase 3: User Story 1 — Visualizar o Quadro de Funcionários com Métricas (P1)

**Goal**: Admin autenticado acessa `GET /api/employees` com paginação e busca; cada funcionário exibe `total_services` e `total_commissions`; UI renderizada em `/funcionarios`.

**Independent Test Criteria**:
- `GET /api/employees` com admin → 200 com shape `{ page, limit, total, pages, employees: [{ id, name, email, phone, total_services, total_commissions, created_at }] }`
- `GET /api/employees?search=Michelle` → filtra por nome/email/phone
- Recepcionista → 403; sem auth → 401; `limit=200` → 400
- Funcionário sem serviços → `total_services: 0, total_commissions: 0.00`
- Página `/funcionarios` renderiza `<EmployeesList />` com busca e paginação

### Tipos e Módulo

- [x] T008 [P] [US1] Criar `features/employees/types.ts` com interfaces: `Employee { id: number; name: string; email: string | null; phone: string | null; total_services: number; total_commissions: number; created_at: string }`, `EmployeesResponse { page: number; limit: number; total: number; pages: number; employees: Employee[] }`, `EmployeesFilters { page?: number; limit?: number; search?: string }`

### Route Handler

- [x] T009 [US1] Criar `app/api/employees/route.ts` com `export async function GET(request: NextRequest)`: (1) `QuerySchema = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().default("") })`; (2) verificar sessão via `createServerClient`; (3) carregar perfil via `createServiceRoleClient` — select `role, salon_id` from `profiles`; (4) verificar `profile.role === "admin"` — 403 se não; (5) chamar `adminClient.rpc("get_employees_list", { p_salon_id, p_search, p_limit, p_offset: (page-1)*limit })`; (6) mapear resultado dividindo `total_commissions` por 100; (7) retornar `EmployeesResponse` com 200

### Hook React Query

- [x] T010 [P] [US1] Criar `features/employees/hooks/use-employees.ts` com `useEmployees(filters: EmployeesFilters = {})` usando `useQuery` do React Query v5: `queryKey: ["employees", { page, limit, search }]`; `queryFn` chama `fetch("/api/employees?" + URLSearchParams({ page, limit, search }))` e retorna `Promise<EmployeesResponse>`; `staleTime: 30_000`; lança erro se `!res.ok`

### Componente UI

- [x] T011 [US1] Criar `features/employees/components/employees-list.tsx` como Client Component espelhando `customers-list.tsx`: (1) campo `<Input>` para busca com `useDebounce` de 400ms (importar de `../hooks/use-debounce` ou criar o hook); (2) renderizar lista `<ul>` com skeleton durante loading; (3) cada item: avatar com iniciais (`bg-muted text-muted-foreground`), nome + email/phone em `text-muted-foreground`, `total_services` (ícone `Users`), `total_commissions` formatado em BRL (`CircleDollarSign`); (4) paginação com `ChevronLeft/ChevronRight`; (5) usar tokens Lumy: `bg-primary` (Plum-600), `bg-muted` (Cream), `text-muted-foreground` (Slate), `border` (Warm Border), fonte Inter via `font-sans`

### Index e Página

- [x] T012 [US1] Criar `features/employees/index.ts` exportando: `export { EmployeesList } from "./components/employees-list"` e `export { useEmployees } from "./hooks/use-employees"` e `export type { Employee, EmployeesFilters, EmployeesResponse } from "./types"`
- [x] T013 [US1] Criar `app/(dashboard)/funcionarios/page.tsx` como Server Component com `import { EmployeesList } from "@/features/employees"` renderizando `<section className="mx-auto flex w-full max-w-6xl flex-col gap-6"><header><h1 className="text-3xl font-semibold tracking-tight">Funcionários</h1><p className="mt-1 text-sm text-muted-foreground">Gerencie a equipe do salão e acompanhe o desempenho.</p></header><EmployeesList /></section>`

---

## Phase 4: Polish & Cross-Cutting Concerns

- [x] T014 Verificar tipagem TypeScript: sem `any` implícito em `route.ts`, `use-employees.ts` e `employees-list.tsx`; confirmar que `total_commissions` é `number` (não string) na interface `Employee`
- [ ] T015 Testar manualmente os 8 cenários do `quickstart.md`: listagem padrão, paginação, busca por nome, busca vazia, métricas zeradas, recepcionista 403, sem auth 401, params inválidos 400
- [x] T016 [P] Verificar se o hook `use-debounce` já existe em `features/customers/hooks/` — se sim, mover para `features/` compartilhado ou importar diretamente de customers (verificar imports cross-feature via index.ts)

---

## Dependencies

```
T001 ──┐
T002 ──┼──▶ T004 ──▶ T005 ──▶ T006 ──▶ T007 (migrations aplicadas)
T003 ──┘                                  │
                                          ▼
                          T008 [P] ──▶ T009 ──▶ T014 ──▶ T015
                          T010 [P] ──▶ T012
                          T011    ──▶ T012
                                    T013 ──▶ T015
                          T016 [P] (pode rodar junto com T011)
```

## Parallel Execution — US1

```
[T001] Ler customers/route.ts   [T002] Ler migrations RPC   [T003] Ler features/customers/
              ↓                           ↓                           ↓
     [T004] Migration 022      [T005] Migration 023        [T006] Migration 024
                                          ↓
                                  [T007] supabase db push
                                          ↓
              [T008] types.ts    [T009] route.ts    [T010] hook    [T011] UI component
              (paralelo)                             (paralelo)    [T016] debounce check (paralelo)
                                          ↓
                                  [T012] index.ts
                                          ↓
                                  [T013] page.tsx
                                          ↓
                              [T014] type check  [T015] testes manuais
```

## Implementation Strategy

**Bloqueante**: T004–T007 (migrations) devem ser concluídas antes de qualquer teste do route handler.  
**MVP**: T001–T013 entrega feature completa (API + UI).  
**Validação**: T014–T016 antes do PR.

**Estimativa total**: ~1.5h (conforme spec original).
