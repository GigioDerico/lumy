# Tasks: Criar Categoria

**Input**: Design documents from `specs/013-create-category/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências pendentes)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Verificar estado atual e confirmar que o arquivo alvo existe

- [ ] T001 Confirmar que `app/api/categories/route.ts` existe com export `GET` (feature #12) antes de adicionar `POST`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Migration que corrige a constraint de unicidade para suportar case-insensitive

**⚠️ CRITICAL**: A migration deve ser aplicada antes do handler POST para garantir que o banco rejeita duplicatas corretamente

- [ ] T002 Criar `supabase/migrations/016_categories_name_ci_unique.sql` com: `ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_name_key` e `CREATE UNIQUE INDEX IF NOT EXISTS categories_name_lower_idx ON public.categories (LOWER(name)) WHERE deleted_at IS NULL`; aplicar com `npx supabase db push`

**Checkpoint**: Migration aplicada — constraint case-insensitive ativa no banco

---

## Phase 3: User Story 1 — Cadastrar Nova Categoria de Serviços (Priority: P1) 🎯 MVP

**Goal**: Handler POST admin-only com validação Zod, INSERT com tratamento de duplicata (409), hook `useCreateCategory` e tipos atualizados

**Independent Test**: `POST /api/categories` com JWT de admin e nome válido retorna 201 com `{ id, name, created_at }`; nome duplicado (qualquer case) retorna 409; receptionist retorna 403; nome vazio retorna 400; categoria criada aparece em `GET /api/categories`

### Implementation for User Story 1

- [ ] T003 [P] [US1] Atualizar `features/services/types.ts` adicionando as interfaces `CreateCategoryPayload { name: string }` e `CreatedCategory { id: number; name: string; created_at: string }` conforme `data-model.md`
- [ ] T004 [P] [US1] Criar `features/services/hooks/use-create-category.ts` com `useMutation` chamando `POST /api/categories`, lançando erros `duplicate_name` / `forbidden` / `validation_error` / `create_error`, invalidando `queryClient.invalidateQueries({ queryKey: ["categories"] })` no `onSuccess` conforme `quickstart.md`
- [ ] T005 [US1] Adicionar `export async function POST(request: NextRequest)` em `app/api/categories/route.ts`: importar `z` de `"zod"` e `NextRequest` de `"next/server"`; definir `CreateCategorySchema` com `z.object({ name: z.string().trim().min(1, "nome obrigatório").max(100, "nome muito longo") })`; autenticar via `createServerClient` + `getUser`; buscar perfil via `adminClient`; verificar `profile.role !== "admin"` → 403; parsear body com Zod → 400; executar `adminClient.from("categories").insert({ name }).select("id, name, created_at").maybeSingle()`; capturar `insertError.code === "23505"` → 409 `duplicate_name`; retornar `NextResponse.json(category, { status: 201 })` conforme `contracts/api.md`
- [ ] T006 [US1] Atualizar `features/services/index.ts` exportando `useCreateCategory`, `CreateCategoryPayload` e `CreatedCategory`

**Checkpoint**: POST funcional, validações ativas, duplicata rejeitada, admin-only, 201 retornado

---

## Phase 4: Polish & Cross-Cutting Concerns

- [ ] T007 Rodar `npx tsc --noEmit` e validar cenários do `quickstart.md`: criação com admin (201), nome duplicado case-insensitive (409), receptionist (403), nome vazio (400), sem auth (401), categoria aparece em GET após criação

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende do Setup — **bloqueia** a US1
- **US1 (Phase 3)**: Depende do T002 (migration aplicada)
  - T003 (types.ts) e T004 (hook) — paralelos entre si
  - T005 (route.ts handler POST) — depende de T002; pode rodar em paralelo com T003 e T004
  - T006 (index.ts) — depende de T003 e T004
- **Polish (Phase 4)**: Depende da US1 completa

### Parallel Opportunities

```
Phase 3:
  T003 (types.ts) ─────────────────────────────────┐
  T004 (use-create-category.ts) ───────────────────┤ independentes entre si
  T005 (route.ts POST) ───── depende de T002 ───────┤ (arquivo diferente de T003/T004)
  T006 (index.ts) ─── depende de T003 + T004
```

---

## Implementation Strategy

### MVP (User Story 1 Apenas)

1. Completar Phase 1: Setup (verificar route existente)
2. Completar Phase 2: Foundational (T002 migration + aplicar)
3. Completar Phase 3: US1 (T003 + T004 + T005 em paralelo → T006)
4. **VALIDAR**: Testar cenários do quickstart.md
5. Completar Phase 4: Polish (TypeScript check)

---

## Notes

- `CreateCategorySchema` fica no arquivo `app/api/categories/route.ts` junto com o handler (não em arquivo separado) — padrão do projeto
- `maybeSingle<CreatedCategory>()` tipado com `CreatedCategory` importado de `@/features/services/types`
- O erro PostgreSQL `23505` é o código padrão para violação de constraint única — capturar em `insertError.code`
- `useCreateCategory` invalida `["categories"]` no `onSuccess` para forçar refetch do `useCategories`
