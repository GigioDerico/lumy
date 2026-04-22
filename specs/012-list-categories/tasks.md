# Tasks: Listar Categorias

**Input**: Design documents from `specs/012-list-categories/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências pendentes)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Verificar estado atual das migrations antes de criar a nova

- [x] T001 Confirmar que a última migration existente em `supabase/migrations/` é `014_create_get_customer_detail.sql` e que a próxima será `015_create_categories.sql`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Migration que cria a tabela `categories`, adiciona `category_id` em `services` e cria a RPC `get_categories`

**⚠️ CRITICAL**: A migration deve ser aplicada antes de qualquer código do Route Handler ou hook

- [x] T002 Criar `supabase/migrations/015_create_categories.sql` com: `CREATE TABLE public.categories (id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE, deleted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`, `CREATE INDEX categories_name_idx ON public.categories (name) WHERE deleted_at IS NULL`, `ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY`, `CREATE POLICY "categories_select_all" ON public.categories FOR SELECT USING (true)`, `ALTER TABLE public.services ADD COLUMN IF NOT EXISTS category_id integer REFERENCES public.categories(id) ON DELETE SET NULL`, `CREATE INDEX services_category_idx ON public.services (category_id) WHERE deleted_at IS NULL`, e a função PL/pgSQL `get_categories()` conforme `quickstart.md`

**Checkpoint**: Migration criada — aplicar com `npx supabase db push` antes de prosseguir

---

## Phase 3: User Story 1 — Consultar Categorias de Serviços Disponíveis (Priority: P1) 🎯 MVP

**Goal**: Endpoint GET público retornando categorias ordenadas com service_count, hook React Query e tipos TypeScript

**Independent Test**: `GET /api/categories` (sem autenticação) retorna `{ categories: [...] }` com categorias ordenadas alfabeticamente e contagem correta de serviços ativos; array vazio quando sem categorias

### Implementation for User Story 1

- [x] T003 [P] [US1] Criar `features/services/types.ts` com as interfaces `Category { id: number; name: string; service_count: number; created_at: string }` e `CategoriesResponse { categories: Category[] }` conforme `data-model.md`
- [x] T004 [P] [US1] Criar `app/api/categories/route.ts` com `export async function GET()`: usar `createServiceRoleClient`, chamar RPC `get_categories` via `adminClient.rpc("get_categories")`, retornar `{ categories: data ?? [] }` em 200 ou `{ error: "internal_error" }` em 500 conforme `contracts/api.md`
- [x] T005 [P] [US1] Criar `features/services/hooks/use-categories.ts` com `useQuery({ queryKey: ["categories"], queryFn: fetch("/api/categories"), staleTime: 5 * 60 * 1000 })` conforme `quickstart.md`
- [x] T006 [US1] Criar `features/services/index.ts` exportando `useCategories` e os tipos `Category`, `CategoriesResponse`

**Checkpoint**: GET /api/categories retorna dados corretos, hook disponível no módulo services

---

## Phase 4: Polish & Cross-Cutting Concerns

- [x] T007 Aplicar migration com `npx supabase db push` e validar cenários do `quickstart.md`: resposta sem auth, array vazio sem categorias, service_count = 0 para categoria sem serviços, erro 500 descartado corretamente

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende do Setup — **bloqueia** a US1
- **US1 (Phase 3)**: Depende do T002 (migration criada e aplicada)
  - T003, T004, T005 — paralelos entre si (arquivos diferentes)
  - T006 — depende de T003 e T005 (importa tipos e hook)
- **Polish (Phase 4)**: Depende da US1 completa

### Parallel Opportunities

```
Phase 3:
  T003 (types.ts) ──────────────────────────────┐
  T004 (route.ts) ──────────────────────────────┤ independentes entre si
  T005 (use-categories.ts) ─────────────────────┘
  T006 (index.ts) ── depende de T003 + T005
```

---

## Implementation Strategy

### MVP (User Story 1 Apenas)

1. Completar Phase 1: Setup (verificar migration)
2. Completar Phase 2: Foundational (T002 migration)
3. **Aplicar migration**: `npx supabase db push`
4. Completar Phase 3: US1 (T003, T004, T005 em paralelo → T006)
5. **VALIDAR**: Testar cenários do quickstart.md
6. Completar Phase 4: Polish

---

## Notes

- A RPC `get_categories()` é necessária porque o query builder do Supabase não suporta GROUP BY com COUNT de forma confiável — a função PL/pgSQL executa o SQL exato da spec
- `category_id` é nullable em `services` para compatibilidade com serviços existentes (sem categoria)
- `staleTime: 5 * 60 * 1000` no hook: categorias mudam raramente, cache de 5 min reduz requests
- O endpoint não usa `createServerClient` (session) pois não há autenticação — apenas `createServiceRoleClient` para a query
