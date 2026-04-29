# Tasks: Atualizar Cliente

**Input**: Design documents from `specs/009-update-customer/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

**Organization**: Tarefas agrupadas por user story para implementação e validação independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story a que a tarefa pertence (US1)

---

## Phase 1: Setup

**Purpose**: Preparar baseline técnico e banco para suportar `updated_at` no PUT.

- [x] T001 Revisar a documentação de Route Handlers em `node_modules/next/dist/docs/` antes de implementar `app/api/customers/[id]/route.ts`
- [x] T002 Criar migration `supabase/migrations/013_update_customers_add_updated_at.sql` adicionando `updated_at`, função `set_updated_at` e trigger `customers_set_updated_at` na tabela `customers`
- [x] T003 Aplicar e validar a migration `supabase/migrations/013_update_customers_add_updated_at.sql` no ambiente alvo (confirmar coluna e trigger em `public.customers`)

---

## Phase 2: Foundational (Tipos Compartilhados)

**Purpose**: Definir tipos TypeScript compartilhados pela API e UI de edição.

**⚠️ CRÍTICO**: A implementação da US1 depende desses tipos.

- [x] T004 Atualizar `features/customers/types.ts` adicionando `UpdatedCustomer` e `UpdateCustomerPayload` (PUT completo com suporte a `null` explícito em `email`, `phone` e `preferences`)

**Checkpoint**: Tipos prontos — implementação da US1 pode começar.

---

## Phase 3: User Story 1 — Editar Dados de um Cliente (Priority: P1) 🎯 MVP

**Goal**: Permitir edição completa de cliente existente via `PUT /api/customers/:id` e dialog na página `/clientes`.

**Independent Test**: Enviar `PUT /api/customers/:id` com body válido completo e receber `200` com `id`, `name`, `email`, `phone`, `preferences`, `updated_at`; na UI, editar no dialog e ver lista atualizada sem reload.

### Implementação US1

- [x] T005 [US1] Criar `app/api/customers/[id]/route.ts` com `export async function PUT()` incluindo: validação Zod do path param `id` (UUID), validação Zod do body completo, autenticação, autorização por role (`admin`/`receptionist`), filtro multi-tenant por `salon_id`, bloqueio de `deleted_at`, checagem de `duplicate_email` com exclusão do próprio `id`, update e retorno `updated_at`
- [x] T006 [P] [US1] Criar `features/customers/hooks/use-update-customer.ts` com `useMutation` para `PUT /api/customers/:id`, mapeamento de erros (`validation_error`, `not_found`, `duplicate_email`) e `queryClient.invalidateQueries({ queryKey: ['customers'] })`
- [x] T007 [P] [US1] Criar `features/customers/components/edit-customer-dialog.tsx` reutilizando padrão visual de `features/customers/components/new-customer-dialog.tsx`, com `react-hook-form` + `zodResolver`, dados pré-preenchidos e envio de payload completo
- [x] T008 [US1] Atualizar `features/customers/components/customers-list.tsx` adicionando ação de editar por cliente, integração com `EditCustomerDialog` e atualização da listagem após sucesso

**Checkpoint**: US1 completa — edição de cliente funcional de ponta a ponta (API + UI).

---

## Phase 4: Polish & Cross-Cutting

**Purpose**: Consolidar exports, validar contrato e garantir estabilidade técnica.

- [x] T009 Atualizar `features/customers/index.ts` exportando `EditCustomerDialog`, `useUpdateCustomer`, `UpdatedCustomer` e `UpdateCustomerPayload`
- [ ] T010 [P] Validar cenários HTTP de `specs/009-update-customer/contracts/api.md` contra `app/api/customers/[id]/route.ts` (200, 400, 401, 403, 404, 409)
- [ ] T011 [P] Executar validação funcional dos cenários de `specs/009-update-customer/quickstart.md` na tela de clientes (`app/(dashboard)/clientes/page.tsx`)
- [x] T012 [P] Executar checagem de tipos TypeScript para mudanças em `app/api/customers/[id]/route.ts`, `features/customers/components/edit-customer-dialog.tsx` e `features/customers/hooks/use-update-customer.ts`

---

## Dependencies & Execution Order

### Dependências de Phase

- **Setup (Phase 1)**: Sem dependências; T003 depende de T002
- **Foundational (Phase 2)**: Depende da conclusão do Setup
- **US1 (Phase 3)**: Depende do Foundational; T008 depende de T006 e T007
- **Polish (Phase 4)**: Depende de US1 concluída

### Dependências da User Story

- **US1 (P1)**: Pode iniciar após Phase 2; não depende de outras user stories

### Oportunidades de Paralelismo

- T006 e T007 podem rodar em paralelo após T005
- T010, T011 e T012 podem rodar em paralelo após T009

---

## Parallel Example: User Story 1

```bash
# Após concluir T005:
Task: "T006 — Criar features/customers/hooks/use-update-customer.ts"
Task: "T007 — Criar features/customers/components/edit-customer-dialog.tsx"

# Após concluir T006 e T007:
Task: "T008 — Atualizar features/customers/components/customers-list.tsx"
```

---

## Implementation Strategy

### MVP First (US1)

1. Concluir Setup (T001–T003)
2. Concluir Foundational (T004)
3. Entregar US1 (T005–T008)
4. **PARAR E VALIDAR**: Testar API e fluxo UI da edição

### Incremental Delivery

1. Base pronta: T001–T004
2. Funcionalidade principal: T005–T008
3. Qualidade final e validação de contrato: T009–T012

---

## Notes

- [P] = arquivos/atividades sem conflito direto e sem dependência imediata
- Endpoint mantém semântica de PUT completo conforme `specs/009-update-customer/spec.md`
- `updated_at` depende de migration/trigger do banco, não de atualização manual no handler
- Priorizar isolamento multi-tenant (`salon_id`) em todas as queries do update
