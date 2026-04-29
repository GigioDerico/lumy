# Tasks: Deletar Cliente

**Input**: Design documents from `specs/011-delete-customer/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências pendentes)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Verificar pré-requisito (arquivo alvo existe)

- [x] T001 Confirmar que `app/api/customers/[id]/route.ts` existe com GET e PUT (features #11 e #12) antes de adicionar DELETE

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Componente AlertDialog necessário para o dialog de confirmação na UI

**⚠️ CRITICAL**: AlertDialog deve existir antes de atualizar `customer-detail.tsx`

- [x] T002 Criar `components/ui/alert-dialog.tsx` usando `import { AlertDialog as AlertDialogPrimitive } from "radix-ui"` seguindo o padrão de `components/ui/dialog.tsx`; exportar: `AlertDialog`, `AlertDialogTrigger`, `AlertDialogContent`, `AlertDialogHeader`, `AlertDialogFooter`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogAction`, `AlertDialogCancel`

**Checkpoint**: AlertDialog pronto — implementação da US1 pode começar

---

## Phase 3: User Story 1 — Remover um Cliente do Cadastro (Priority: P1) 🎯 MVP

**Goal**: Endpoint DELETE funcional com soft delete admin-only, botão de confirmação no detalhe do cliente, redirect após exclusão

**Independent Test**: `DELETE /api/customers/:id` com JWT de admin retorna 200; cliente some da listagem; receptionist recebe 403; clicar "Excluir" no detalhe abre AlertDialog e após confirmação redireciona para `/clientes`

### Implementation for User Story 1

- [x] T003 [US1] Adicionar `export async function DELETE()` em `app/api/customers/[id]/route.ts`: validar UUID com `ParamsSchema` (já existente no arquivo), autenticar com `createServerClient`, verificar `profile.role === "admin"` (retornar 403 para outros roles), executar `adminClient.from("customers").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("salon_id", salonId).is("deleted_at", null).select("id", { count: "exact", head: true })`, retornar 404 se count === 0, retornar 200 `{ message: "Cliente deletado com sucesso" }` conforme `contracts/api.md`
- [x] T004 [P] [US1] Criar hook `features/customers/hooks/use-delete-customer.ts` com `useMutation` chamando `DELETE /api/customers/${id}`, lançando erros nomeados `not_found` / `forbidden` / `delete_error`, e invalidando `queryClient.invalidateQueries({ queryKey: ["customers"] })` e `queryClient.invalidateQueries({ queryKey: ["customer", id] })` no `onSuccess` conforme `quickstart.md`
- [x] T005 [US1] Atualizar `features/customers/components/customer-detail.tsx`: importar `useDeleteCustomer`, `AlertDialog` e seus sub-componentes de `@/components/ui/alert-dialog`, `useRouter` de `next/navigation`; adicionar botão "Excluir cliente" visível apenas quando `profile.role === "admin"` (passar `isAdmin: boolean` como prop ou usar contexto de sessão); envolver em `AlertDialog` com título "Confirmar exclusão", descrição "Esta ação não pode ser desfeita. O cliente será removido da listagem permanentemente.", botões "Cancelar" e "Excluir"; após `mutate(customerId)` bem-sucedido chamar `router.push("/clientes")`

> **Nota sobre isAdmin**: `customer-detail.tsx` é Client Component — obter role via hook ou prop passada pela Server Component `app/(dashboard)/clientes/[id]/page.tsx` que pode fazer fetch do perfil server-side

**Checkpoint**: DELETE funcional, AlertDialog aparece na página de detalhe para admins, exclusão redireciona para `/clientes`

---

## Phase 4: Polish & Cross-Cutting Concerns

- [x] T006 Atualizar `features/customers/index.ts` exportando `useDeleteCustomer`
- [x] T007 Validar cenários do `quickstart.md`: exclusão com admin, 403 com receptionist, cliente já deletado = 404, ID inválido = 400, verificar que cliente some da listagem após exclusão

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende do Setup — **bloqueia** a US1
- **US1 (Phase 3)**: Depende do T002 (AlertDialog)
  - T003 (handler DELETE) — pode iniciar após T001
  - T004 (hook) — paralelo com T003 e T005
  - T005 (UI) — depende de T002 (AlertDialog) e T004 (hook)
- **Polish (Phase 4)**: Depende da US1 completa

### Parallel Opportunities

```
Phase 3:
  T003 (handler DELETE) ─────────────────────────────┐
  T004 (hook) ────────────────────────────────────────┤ independentes entre si
  T005 (UI no customer-detail) ── depende de T002 + T004
```

---

## Implementation Strategy

### MVP (User Story 1 Apenas)

1. Completar Phase 1: Setup (verificar arquivo existente)
2. Completar Phase 2: Foundational (T002 AlertDialog)
3. Completar Phase 3: US1 (T003 handler + T004 hook + T005 UI)
4. **VALIDAR**: Testar cenários do quickstart.md
5. Completar Phase 4: Polish

---

## Notes

- O `ParamsSchema` e `ALLOWED_ROLES` já existem em `[id]/route.ts` — para DELETE usar `const DELETE_ADMIN_ONLY = "admin"` ou verificar diretamente `profile.role !== "admin"`
- O botão de exclusão só aparece para admins: a Server Component `page.tsx` pode passar `isAdmin` como prop, ou o hook de sessão pode prover o role no Client Component
- AlertDialog deve bloquear fechar com Escape/click-fora (comportamento padrão do Radix AlertDialog) — não precisa de configuração adicional
- `invalidateQueries` deve invalidar tanto `["customers"]` (listagem) quanto `["customer", id]` (detalhe) para manter o cache consistente
