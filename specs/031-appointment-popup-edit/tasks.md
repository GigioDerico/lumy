# Tasks: Padrão de Popup de Detalhes e Edição nas Listas

**Input**: Design documents from `/specs/031-appointment-popup-edit/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1, US2, US3)

---

## Phase 1: Setup

**Purpose**: Confirmar o baseline técnico dos módulos alvo antes da refatoração dos popups.

- [X] T001 Mapear pontos de entrada das listas em `app/(dashboard)/agenda/page.tsx`, `app/(dashboard)/clientes/page.tsx`, `app/(dashboard)/funcionarios/page.tsx` e `app/(dashboard)/services/page.tsx`
- [X] T002 [P] Revisar o estado atual de linha clicável e dialog em `features/appointments/components/appointments-full-list.tsx`, `features/appointments/components/appointments-list.tsx`, `features/customers/components/customers-list.tsx`, `features/employees/components/employees-list.tsx` e `features/services/components/services-management.tsx`
- [X] T003 [P] Revisar contratos de update reutilizados em `app/api/customers/[id]/route.ts`, `app/api/employees/[id]/route.ts`, `app/api/services/[id]/route.ts` e `app/api/appointments/[id]/route.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Criar fundação compartilhada de estado/UX para edição inline no popup.

**⚠️ CRÍTICO**: Nenhuma user story deve começar antes desta fase.

- [X] T004 Criar componente compartilhado de confirmação de descarte em `components/shared/discard-changes-alert.tsx`
- [X] T005 [P] Criar utilitário de estado de edição (`view/edit`, `dirty`, `saving`) em `lib/detail-popup-edit-state.ts`
- [X] T006 [P] Criar bloco compartilhado de ações de popup (Editar/Salvar/Cancelar/Fechar) em `components/shared/detail-popup-actions.tsx`
- [X] T007 Integrar exports dos componentes compartilhados em `components/shared/index.ts`

**Checkpoint**: Fundamentos de popup e confirmação de descarte prontos para uso nos módulos.

---

## Phase 3: User Story 1 - Abrir Detalhes da Linha em Todas as Listas (Priority: P1) 🎯 MVP

**Goal**: Clique na linha abre popup com detalhes completos em clientes, funcionários, serviços e agendamentos.

**Independent Test**: Em cada lista alvo, clicar em uma linha abre popup do item correto e fechar mantém estado da lista.

### Implementation for User Story 1

- [X] T008 [P] [US1] Refatorar linha de cliente para abrir popup de detalhes em `features/customers/components/customers-list.tsx`
- [X] T009 [P] [US1] Criar conteúdo de detalhes de cliente em `features/customers/components/customer-details-content.tsx`
- [X] T010 [P] [US1] Refatorar linha de funcionário para abrir popup de detalhes em `features/employees/components/employees-list.tsx`
- [X] T011 [P] [US1] Criar conteúdo de detalhes de funcionário em `features/employees/components/employee-details-content.tsx`
- [X] T012 [P] [US1] Refatorar linha de serviço para abrir popup de detalhes em `features/services/components/services-management.tsx`
- [X] T013 [P] [US1] Criar conteúdo de detalhes de serviço em `features/services/components/service-details-content.tsx`
- [X] T014 [US1] Refatorar popup de agendamento para abrir em modo detalhes por clique na linha em `features/appointments/components/appointments-full-list.tsx`
- [X] T015 [US1] Aplicar mesmo padrão de detalhes por linha em `features/appointments/components/appointments-list.tsx`
- [X] T016 [US1] Ajustar exports públicos dos módulos após criação dos novos componentes em `features/customers/index.ts`, `features/employees/index.ts`, `features/services/index.ts` e `features/appointments/index.ts`

**Checkpoint**: Todos os módulos alvo já abrem popup de detalhes por clique na linha.

---

## Phase 4: User Story 2 - Editar Item no Mesmo Popup (Priority: P1)

**Goal**: Editar no próprio popup com salvar/cancelar, confirmação de descarte e refetch pós-sucesso.

**Independent Test**: Em cada módulo, entrar em edição no popup, salvar fecha + refetch; cancelar descarta; fechar com dirty pede confirmação.

### Implementation for User Story 2

- [X] T017 [US2] Implementar modo edição + draft para cliente no popup em `features/customers/components/customer-details-content.tsx`
- [X] T018 [US2] Integrar salvar/cancelar de cliente com `useUpdateCustomer` e fechamento com refetch em `features/customers/components/customers-list.tsx`
- [X] T019 [US2] Implementar modo edição + draft para funcionário no popup em `features/employees/components/employee-details-content.tsx`
- [X] T020 [US2] Integrar salvar/cancelar de funcionário com `useUpdateEmployee` e fechamento com refetch em `features/employees/components/employees-list.tsx`
- [X] T021 [US2] Implementar modo edição + draft para serviço no popup em `features/services/components/service-details-content.tsx`
- [X] T022 [US2] Integrar salvar/cancelar de serviço com `useUpdateService` e fechamento com refetch em `features/services/components/services-management.tsx`
- [X] T023 [US2] Implementar edição de agendamento no popup com campos já permitidos no módulo em `features/appointments/components/appointments-full-list.tsx`
- [X] T024 [US2] Aplicar o mesmo fluxo de edição de agendamento no card/lista resumida em `features/appointments/components/appointments-list.tsx`
- [X] T025 [US2] Aplicar confirmação de descarte em fechamento com alterações pendentes usando `components/shared/discard-changes-alert.tsx` nos arquivos `features/customers/components/customer-details-content.tsx`, `features/employees/components/employee-details-content.tsx`, `features/services/components/service-details-content.tsx`, `features/appointments/components/appointments-full-list.tsx` e `features/appointments/components/appointments-list.tsx`
- [X] T026 [US2] Exibir ação `Editar` desabilitada com mensagem de permissão insuficiente em `features/customers/components/customer-details-content.tsx`, `features/employees/components/employee-details-content.tsx`, `features/services/components/service-details-content.tsx`, `features/appointments/components/appointments-full-list.tsx` e `features/appointments/components/appointments-list.tsx`

**Checkpoint**: Fluxo completo de edição in-popup funcionando com regras de permissão e descarte.

---

## Phase 5: User Story 3 - Padronização de Experiência Entre Módulos (Priority: P2)

**Goal**: Garantir padrão visual e de interação consistente entre clientes, funcionários, serviços e agendamentos.

**Independent Test**: Alternar entre as quatro listas e verificar o mesmo padrão de abertura, edição, salvar, cancelar e mensagens.

### Implementation for User Story 3

- [X] T027 [US3] Padronizar estrutura visual do popup (header, blocos de detalhe e ordem de ações) em `features/customers/components/customer-details-content.tsx`, `features/employees/components/employee-details-content.tsx`, `features/services/components/service-details-content.tsx`, `features/appointments/components/appointments-full-list.tsx` e `features/appointments/components/appointments-list.tsx`
- [X] T028 [US3] Padronizar textos e estados de botões (`Editar`, `Salvar`, `Cancelar`, `Fechar`) em `components/shared/detail-popup-actions.tsx`
- [X] T029 [US3] Garantir exibição de serviços inativos na lista com fundo vermelho leve e abertura normal do popup por clique na linha em `features/services/components/services-management.tsx`
- [X] T030 [US3] Alinhar feedback de erro em contexto de popup para todos os módulos com base nos erros de hook existentes em `features/customers/hooks/use-update-customer.ts`, `features/employees/hooks/use-update-employee.ts`, `features/services/hooks/use-update-service.ts` e `features/appointments/hooks/use-update-appointment.ts`

**Checkpoint**: Experiência padronizada entre os quatro módulos alvo.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Fechamento técnico e validação final da feature.

- [ ] T031 [P] Atualizar instruções de validação funcional final em `specs/031-appointment-popup-edit/quickstart.md`
- [X] T032 Executar build de validação com `npm run build`
- [ ] T033 Validar manualmente os cenários do quickstart em `/agenda`, `/clientes`, `/funcionarios` e `/services`
- [ ] T034 Revisar aderência final entre implementação e contrato em `specs/031-appointment-popup-edit/contracts/api.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: inicia imediatamente.
- **Phase 2 (Foundational)**: depende de Phase 1 e bloqueia todas as user stories.
- **Phase 3 (US1)**: depende de Phase 2.
- **Phase 4 (US2)**: depende de US1 concluída.
- **Phase 5 (US3)**: depende de US2 concluída.
- **Phase 6 (Polish)**: depende das user stories concluídas.

### User Story Dependencies

- **US1 (P1)**: primeira entrega funcional (MVP) após fundação.
- **US2 (P1)**: depende da base de popup detalhado criada na US1.
- **US3 (P2)**: consolida consistência sobre os fluxos já implementados em US1+US2.

### Task Graph (alto nível)

```text
T001-T003 -> T004-T007 -> T008-T016 -> T017-T026 -> T027-T030 -> T031-T034
```

---

## Parallel Opportunities

- Setup: `T002` e `T003` podem rodar em paralelo.
- Foundational: `T005` e `T006` podem rodar em paralelo após `T004`.
- US1: `T008/T009`, `T010/T011` e `T012/T013` podem rodar em paralelo por módulo.
- Polish: `T031` pode rodar em paralelo com preparação de validação manual antes de `T033`.

---

## Parallel Example: User Story 1

```bash
# Clientes em paralelo com Funcionários:
Task: "T008 [P] [US1] Refatorar linha de cliente para abrir popup de detalhes em features/customers/components/customers-list.tsx"
Task: "T010 [P] [US1] Refatorar linha de funcionário para abrir popup de detalhes em features/employees/components/employees-list.tsx"

# Conteúdo de popup em paralelo:
Task: "T009 [P] [US1] Criar conteúdo de detalhes de cliente em features/customers/components/customer-details-content.tsx"
Task: "T011 [P] [US1] Criar conteúdo de detalhes de funcionário em features/employees/components/employee-details-content.tsx"
Task: "T013 [P] [US1] Criar conteúdo de detalhes de serviço em features/services/components/service-details-content.tsx"
```

---

## Implementation Strategy

### MVP First

1. Concluir Phase 1 + Phase 2.
2. Entregar US1 completa (Phase 3).
3. Validar abertura de popup por clique em todas as listas alvo.

### Incremental Delivery

1. Entregar US1 (detalhes por clique).
2. Entregar US2 (edição inline com descarte/refetch).
3. Entregar US3 (padronização visual/comportamental).
4. Finalizar com build + validação manual.

### Notes

- Não criar endpoints novos nesta feature; reutilizar contratos existentes.
- Manter escopo estrito dos módulos definidos no clarify: `clientes`, `funcionarios`, `services`, `agendamentos`.
- Campos editáveis devem respeitar exatamente o que já é permitido hoje em cada módulo.
