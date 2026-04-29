# Tasks: Deletar Serviço

**Input**: Design documents from `/specs/017-delete-service/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Verificar estado atual dos arquivos antes da implementação

- [x] T001 Ler `app/api/services/[id]/route.ts` para confirmar tipos `ProfileRow` e `ParamsSchema` reutilizáveis
- [x] T002 [P] Ler `features/services/index.ts` para confirmar exports existentes antes de adicionar `useDeleteService`

---

## Phase 2: Foundational

> Sem dependências bloqueantes externas — `deleted_at` já existe em `services`, sem migration necessária.

---

## Phase 3: User Story 1 — Remover um Serviço do Catálogo (P1)

**Goal**: Admin autenticado executa DELETE /api/services/:id → serviço marcado com `deleted_at`; hook React Query invalida cache.

**Independent Test Criteria**:
- `DELETE /api/services/42` com admin autenticado → 200 `{ message: "Serviço deletado com sucesso" }`
- Segunda chamada ao mesmo ID → 404
- Recepcionista → 403; sem auth → 401; ID inválido (`abc`) → 400

### Implementação

- [x] T003 [US1] Adicionar handler `export async function DELETE()` ao final de `app/api/services/[id]/route.ts` seguindo o padrão do `PUT` existente: validar `ParamsSchema`, verificar sessão via `createServerClient`, carregar perfil via `createServiceRoleClient`, checar `is_active` + `role === "admin"`, executar UPDATE soft delete (`deleted_at = new Date().toISOString()`) filtrando por `public_id + salon_id + deleted_at IS NULL`, retornar 404 se `deleted.length === 0`, retornar 200 `{ message: "Serviço deletado com sucesso" }`
- [x] T004 [P] [US1] Criar `features/services/hooks/use-delete-service.ts` com hook `useDeleteService` usando `useMutation` do React Query v5: `mutationFn` chama `fetch(\`/api/services/${id}\`, { method: "DELETE" })`, trata 400/401/403/404 lançando `Error` com código, `onSuccess` invalida `queryKey: ["services"]`
- [x] T005 [US1] Adicionar `export { useDeleteService } from "./hooks/use-delete-service";` em `features/services/index.ts`

---

## Phase 4: Polish & Cross-Cutting Concerns

- [x] T006 Verificar tipagem TypeScript: confirmar que não há `any` implícito em `use-delete-service.ts` e que o tipo de retorno do `mutationFn` é `Promise<{ message: string }>`
- [ ] T007 Testar manualmente os 6 cenários do `quickstart.md` (sucesso, dupla exclusão, outro salão, recepcionista, sem auth, ID inválido)

---

## Dependencies

```
T001 ──┐
       ├──▶ T003 ──▶ T006 ──▶ T007
T002 ──┘
T004 ──▶ T005 ──▶ T006
```

- T003 e T004 podem executar em paralelo (arquivos diferentes)
- T005 depende de T004 (arquivo criado antes do export)
- T006 e T007 dependem de T003, T004 e T005 completos

## Parallel Execution — US1

```
[T001] Ler route.ts          [T002] Ler index.ts
         ↓                            ↓
[T003] Adicionar DELETE    [T004] Criar use-delete-service.ts
         ↓                            ↓
                  [T005] Export em index.ts
                            ↓
              [T006] Verificar tipagem
                            ↓
              [T007] Testes manuais
```

## Implementation Strategy

**MVP**: Completar T001–T005 entrega a feature completa (API + hook).  
T006–T007 são validação — recomendado antes do PR.

**Estimativa total**: ~1h (conforme spec original).
