# Tasks: Visualização de Agenda em Lista e Calendário

**Input**: Design documents from `/specs/032-appointments-calendar-view/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1, US2, US3)

---

## Phase 1: Setup

**Purpose**: Confirmar baseline técnico da agenda e dos contratos existentes antes da implementação.

- [X] T001 Mapear pontos de entrada da tela de agenda em `app/(dashboard)/agenda/page.tsx` e `features/appointments/components/appointments-full-list.tsx`
- [X] T002 [P] Revisar contrato atual de listagem em `app/api/appointments/route.ts` para preservar comportamento da visão `Lista`
- [X] T003 [P] Revisar fluxo de detalhes/edição já existente em `features/appointments/components/appointment-details-content.tsx` para reuso no calendário
- [X] T004 [P] Revisar tipos e hooks atuais em `features/appointments/types.ts` e `features/appointments/hooks/use-appointments.ts` para extensão do modo calendário

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Criar base compartilhada de dados, tipos e cálculo de período para todas as user stories.

**⚠️ CRÍTICO**: Nenhuma user story deve começar antes desta fase.

- [X] T005 Criar endpoint `GET /api/appointments/calendar` com validação inicial de query (`range_start`, `range_end`) em `app/api/appointments/calendar/route.ts`
- [X] T006 Implementar autenticação/autorização e escopo multi-tenant (`salon_id`, `deleted_at IS NULL`, regra de role `professional`) em `app/api/appointments/calendar/route.ts`
- [X] T007 Implementar query de agendamentos por intervalo com joins e ordenação (`start_time ASC`) em `app/api/appointments/calendar/route.ts`
- [X] T008 [P] Adicionar tipos de calendário (`CalendarViewMode`, `CalendarGranularity`, `CalendarRange`, `CalendarAppointmentItem`, `CalendarResponse`) em `features/appointments/types.ts`
- [X] T009 [P] Criar utilitários de período em timezone fixo (`America/Sao_Paulo`) com cálculo de `month/week/day` em `features/appointments/lib/calendar-period.ts`
- [X] T010 Criar hook de consulta por intervalo `useAppointmentsCalendar` em `features/appointments/hooks/use-appointments-calendar.ts`
- [X] T011 Atualizar exports públicos de hooks e tipos em `features/appointments/index.ts`

**Checkpoint**: Fundação pronta para alternância de visualização e renderização de calendário.

---

## Phase 3: User Story 1 - Alternar entre Lista e Calendário (Priority: P1) 🎯 MVP

**Goal**: Permitir troca entre modos `Lista` e `Calendário` preservando contexto e preferência do usuário.

**Independent Test**: Em `/agenda`, alternar entre modos sem reload, manter filtros/período e reabrir no último modo usado.

### Implementation for User Story 1

- [X] T012 [US1] Implementar estado de visualização (`list|calendar`) e persistência em storage local em `features/appointments/components/appointments-full-list.tsx`
- [X] T013 [US1] Implementar controles de toggle de modo (`Lista`/`Calendário`) e fallback visual para carregamento/erro do calendário em `features/appointments/components/appointments-full-list.tsx`
- [X] T014 [US1] Aplicar regra de primeiro acesso ao calendário com granularidade padrão `Semana` em `features/appointments/components/appointments-full-list.tsx`
- [X] T015 [US1] Integrar hook `useAppointmentsCalendar` no fluxo de `AppointmentsFullList`, mantendo `useAppointments` para modo `Lista`, em `features/appointments/components/appointments-full-list.tsx`

**Checkpoint**: Usuário alterna entre lista e calendário com preferência restaurada e sem regressão da lista atual.

---

## Phase 4: User Story 2 - Navegar no Calendário por Mês, Semana e Dia (Priority: P1)

**Goal**: Oferecer visões `Mês`, `Semana` e `Dia` com navegação `anterior/hoje/próximo` e início da semana na segunda-feira.

**Independent Test**: No modo calendário, trocar granularidade e navegar períodos exibindo agendamentos corretos para o intervalo ativo.

### Implementation for User Story 2

- [X] T016 [P] [US2] Criar componente de calendário com estrutura base e estados vazios/erro em `features/appointments/components/appointments-calendar-view.tsx`
- [X] T017 [US2] Implementar renderização da visão `Mês` com agrupamento por dia em `features/appointments/components/appointments-calendar-view.tsx`
- [X] T018 [US2] Implementar renderização da visão `Semana` com início na segunda-feira em `features/appointments/components/appointments-calendar-view.tsx`
- [X] T019 [US2] Implementar renderização da visão `Dia` com ordenação temporal em `features/appointments/components/appointments-calendar-view.tsx`
- [X] T020 [US2] Implementar navegação de período (`anterior`, `hoje`, `próximo`) por granularidade em `features/appointments/components/appointments-full-list.tsx`
- [X] T021 [US2] Conectar componente `AppointmentsCalendarView` ao container principal da agenda em `features/appointments/components/appointments-full-list.tsx`
- [X] T022 [US2] Garantir formatação de datas/horas do calendário em timezone fixo `America/Sao_Paulo` usando utilitários compartilhados em `features/appointments/components/appointments-calendar-view.tsx` e `features/appointments/lib/calendar-period.ts`

**Checkpoint**: Visões mês/semana/dia funcionam com navegação consistente e período correto.

---

## Phase 5: User Story 3 - Manter Consistência de Dados e Ações da Agenda (Priority: P2)

**Goal**: Garantir consistência entre lista e calendário para dados, status e ação de abrir detalhes/edição.

**Independent Test**: Comparar mesmo intervalo em lista e calendário, verificar equivalência de registros e abertura do popup de detalhes ao clicar em item do calendário.

### Implementation for User Story 3

- [X] T023 [US3] Reutilizar abertura de popup de detalhes/edição ao clicar em item do calendário em `features/appointments/components/appointments-calendar-view.tsx` e `features/appointments/components/appointments-full-list.tsx`
- [X] T024 [US3] Implementar diferenciação visual por status (`Confirmado`, `Pendente`, `Finalizado`, `Cancelado`) no calendário em `features/appointments/components/appointments-calendar-view.tsx`
- [X] T025 [US3] Garantir exibição de agendamentos cancelados no calendário com estilo distinto em `features/appointments/components/appointments-calendar-view.tsx`
- [X] T026 [US3] Garantir que clique em célula vazia não aciona criação de agendamento em `features/appointments/components/appointments-calendar-view.tsx`
- [X] T027 [US3] Alinhar mapeamento de payload entre `GET /api/appointments` e `GET /api/appointments/calendar` para manter estrutura compatível em `app/api/appointments/calendar/route.ts` e `features/appointments/types.ts`
- [X] T028 [US3] Validar consistência de filtros (`status`, `employee_id`, `customer_id`) entre modos em `features/appointments/components/appointments-full-list.tsx`, `features/appointments/hooks/use-appointments.ts` e `features/appointments/hooks/use-appointments-calendar.ts`

**Checkpoint**: Lista e calendário exibem dados consistentes e compartilham o mesmo fluxo de detalhes/edição.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Fechamento técnico e validação final da feature.

- [ ] T029 [P] Atualizar checklist de validação manual com cenários finais em `specs/032-appointments-calendar-view/quickstart.md`
- [X] T030 Executar build de validação com `npm run build` a partir de `package.json`
- [ ] T031 Validar manualmente os cenários de `specs/032-appointments-calendar-view/quickstart.md` em `/agenda`
- [X] T032 Revisar aderência final entre implementação e contrato em `specs/032-appointments-calendar-view/contracts/api.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: inicia imediatamente.
- **Phase 2 (Foundational)**: depende da Phase 1 e bloqueia todas as user stories.
- **Phase 3 (US1)**: depende da Phase 2.
- **Phase 4 (US2)**: depende da fundação e do container de alternância definido na US1.
- **Phase 5 (US3)**: depende de US1 + US2 para consolidar consistência entre modos.
- **Phase 6 (Polish)**: depende das user stories concluídas.

### User Story Dependencies

- **US1 (P1)**: primeira entrega de valor (alternância de visualização e persistência de preferência).
- **US2 (P1)**: depende da alternância ativa para renderizar granularidades e navegação.
- **US3 (P2)**: consolida consistência de dados/ações após calendário funcional.

### Task Graph (alto nível)

```text
T001-T004 -> T005-T011 -> T012-T015 -> T016-T022 -> T023-T028 -> T029-T032
```

---

## Parallel Opportunities

- Setup: `T002`, `T003` e `T004` podem rodar em paralelo.
- Foundational: `T008` e `T009` podem rodar em paralelo após início da fase.
- US2: `T017`, `T018` e `T019` podem avançar em paralelo no mesmo componente por blocos independentes de granularidade.
- Polish: `T029` pode rodar em paralelo com preparação para `T031`.

---

## Parallel Example: User Story 2

```bash
# Implementações paralelas por granularidade:
Task: "T017 [US2] Implementar renderização da visão Mês em features/appointments/components/appointments-calendar-view.tsx"
Task: "T018 [US2] Implementar renderização da visão Semana em features/appointments/components/appointments-calendar-view.tsx"
Task: "T019 [US2] Implementar renderização da visão Dia em features/appointments/components/appointments-calendar-view.tsx"
```

---

## Implementation Strategy

### MVP First (US1)

1. Concluir Phase 1 + Phase 2.
2. Entregar US1 completa (alternância e persistência).
3. Validar independentemente em `/agenda` antes de avançar.

### Incremental Delivery

1. Entregar US1 (Lista/Calendário + preferência).
2. Entregar US2 (Mês/Semana/Dia + navegação).
3. Entregar US3 (consistência de dados, status e popup).
4. Finalizar com build e validação manual.

### Notes

- Não incluir criação rápida de agendamento por clique em célula vazia nesta feature.
- Timezone operacional fixo é `America/Sao_Paulo` em lista e calendário.
- Preservar contrato atual de `GET /api/appointments` para evitar regressão na visão lista.
