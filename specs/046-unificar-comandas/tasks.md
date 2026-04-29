# Tasks: Unificação da Tela de Comandas

**Input**: Design documents from `specs/046-unificar-comandas/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅

**Tests**: Não solicitados explicitamente — tarefas de teste RLS incluídas na fase de polimento (obrigatório pela Constitution §II).

**Organization**: Tarefas organizadas por user story para entrega incremental e testável.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1–US5)

---

## Phase 1: Setup (Infraestrutura compartilhada)

**Purpose**: Dependências, estrutura de diretórios e tipos base.

- [X] T001 Verificar/instalar dependências de drag-and-drop em `package.json` (`@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`)
- [X] T002 Criar estrutura de diretórios `features/comandas/actions/`, `features/comandas/components/`, `features/comandas/hooks/`
- [X] T003 [P] Criar `features/comandas/types.ts` com tipos `ComandaCard`, `ComandasKpis`, `ComandasBoard`, `ComandasPeriod`, `CreateComandaPayload`, `UpdateComandaStatusPayload`, `UpdateComandaPayload`, `ComandaStatus` conforme `data-model.md`
- [X] T004 [P] Criar migration `supabase/migrations/048_create_get_comandas_board_fn.sql` com função RPC `get_comandas_board(p_salon_id, p_start_date, p_end_date, p_employee_id?)` conforme assinatura em `data-model.md`

**Checkpoint**: Estrutura criada, tipos definidos, migration pronta para aplicar.

---

## Phase 2: Foundational (Pré-requisitos bloqueantes)

**Purpose**: Infraestrutura que DEVE estar completa antes de qualquer user story.

⚠️ **CRÍTICO**: Nenhuma user story pode começar até esta fase estar completa.

- [X] T005 Aplicar migration `048` no Supabase local (`supabase db reset` ou `supabase migration up`) e verificar que a função `get_comandas_board` existe
- [X] T006 Criar `features/comandas/actions/get-comandas-board.ts` — Server Action que lê `salon_id` e `profile.role` da sessão, aplica filtro de `employee_id` para role `professional`, chama RPC `get_comandas_board`, retorna `ComandasBoard`; validar input com Zod (`GetComandasBoardSchema`) conforme `contracts/server-actions.md`
- [X] T007 Criar `features/comandas/hooks/use-comandas-board.ts` — React Query hook com `staleTime: 30_000` que chama `getComandasBoard` com o período selecionado
- [X] T008 Criar `app/(dashboard)/comandas/page.tsx` — Server Component com verificação de autenticação (padrão do projeto), renderiza `<ComandasPage />`
- [X] T009 Atualizar `components/lumy/dashboard-shell.tsx` — substituir `{ href: "/recepcao", label: "Recepção", icon: Sparkles }` por `{ href: "/comandas", label: "Comandas", icon: ClipboardList }`
- [X] T010 Atualizar `app/(dashboard)/recepcao/page.tsx` — substituir conteúdo por redirect permanente `redirect('/comandas')` (Next.js `import { redirect } from 'next/navigation'`)

**Checkpoint**: Rota `/comandas` acessível, sidebar atualizado, `/recepcao` redireciona.

---

## Phase 3: User Story 1 — Visualizar Visão Geral de Comandas (Priority: P1) 🎯 MVP

**Goal**: Tela `/comandas` exibe 4 KPIs e quadro kanban com dados da semana atual.

**Independent Test**: Acessar `/comandas` → ver 4 cards KPI com valores reais + kanban com 3 colunas e cards das comandas da semana atual.

### Implementation

- [X] T011 [US1] Criar `features/comandas/components/kpi-cards.tsx` — 4 cards: Abertas, Em Atendimento, Fechadas, Faturamento; recebe `ComandasKpis` como prop; Faturamento exibe valor em R$ + delta % vs. período anterior; usar tokens Plum/Cream/Rose do Lumy Design System
- [X] T012 [P] [US1] Criar `features/comandas/components/comanda-card.tsx` — card do kanban com: número `CMD-${publicId.padStart(4,'0')}`, nome do cliente, horário agendado (`scheduledTime` formatado com date-fns-tz), chips de serviços, profissional e total estimado em R$; usar tokens do design system conforme `lumy-design-system/project/pages/comandas.png`
- [X] T013 [US1] Criar `features/comandas/components/comandas-kanban.tsx` — quadro com 3 colunas fixas (Abertas / Em Atendimento / Fechadas); recebe `ComandasBoard['board']` como prop; contador de cards por coluna; estado vazio por coluna; sem drag-and-drop nesta fase (adicionado em US5)
- [X] T014 [US1] Criar `features/comandas/components/period-selector.tsx` — stub inicial com label "Esta semana" e data range exibida; funcionalidade completa implementada em US4 (T026)
- [X] T015 [US1] Criar `features/comandas/components/comandas-page.tsx` — componente principal Client Component; usa `use-comandas-board` com período padrão (semana atual via `startOfWeek/endOfWeek` date-fns-tz, `weekStartsOn: 1`); renderiza `<KpiCards>`, header com `<PeriodSelector>` e `<NovaComandasDialog>` (stub), `<ComandasKanban>`
- [X] T016 [US1] Criar `features/comandas/index.ts` — exportar `ComandasPage` e demais componentes públicos

**Checkpoint**: US1 completa — `/comandas` exibe KPIs reais e kanban funcional com dados da semana atual.

---

## Phase 4: User Story 2 — Criar Comanda Manualmente (Priority: P1)

**Goal**: Botão "+ Nova Comanda" abre modal com formulário; comanda criada aparece no kanban em "Abertas".

**Independent Test**: Clicar em "+ Nova Comanda" → preencher cliente/serviço/profissional → confirmar → card CMD aparece na coluna Abertas.

### Implementation

- [X] T017 [US2] Criar `features/comandas/actions/create-comanda.ts` — Server Action com `CreateComandaSchema` (Zod); cria `cashier_ticket` com status `em_aberto` + `cashier_ticket_items`; vincula `appointment_id` se fornecido; retorna `{ id, publicId, cmdNumber }` conforme `contracts/server-actions.md`
- [X] T018 [US2] Criar `features/comandas/hooks/use-create-comanda.ts` — React Query mutation wrapping `createComanda`; invalida query `comandas-board` no `onSuccess`
- [X] T019 [US2] Criar `features/comandas/components/nova-comanda-dialog.tsx` — modal com `react-hook-form` + `zod` resolver; campos: cliente (combobox com busca), serviços (multi-select), profissional (select), horário opcional; ao confirmar chama `useCreateComanda`; toast de sucesso com número CMD; validação de campos obrigatórios com mensagens de erro inline
- [X] T020 [US2] Atualizar `features/comandas/components/comandas-page.tsx` — substituir stub por `<NovaComandasDialog />` real no header

**Checkpoint**: US2 completa — criação manual de comanda funcional end-to-end.

---

## Phase 5: User Story 3 — Criar Comanda a partir do Agendamento (Priority: P2)

**Goal**: Botão "Criar Comanda" nos agendamentos ativos; comanda criada com dados pré-preenchidos; botão desabilitado se já existe comanda.

**Independent Test**: Acessar `/agenda` → localizar agendamento ativo → clicar "Criar Comanda" → comanda aparece no kanban `/comandas` em Abertas com dados do agendamento.

### Implementation

- [X] T021 [US3] Criar `features/comandas/actions/create-comanda-from-appointment.ts` — Server Action com `CreateFromAppointmentSchema` (Zod); lê agendamento para pré-preencher dados; verifica duplicidade (retorna `existingComandaId` se já existe); bloqueia `Cancelado`/`Finalizado` com erro `APPOINTMENT_NOT_ELIGIBLE` conforme `contracts/server-actions.md`
- [X] T022 [US3] Criar `features/appointments/components/criar-comanda-button.tsx` — botão com ícone; recebe `appointmentId`, `appointmentStatus`, e `existingComandaId?`; chama `createComandaFromAppointment`; desabilitado com tooltip "Comanda já criada" se `existingComandaId` presente; oculto para status `Cancelado`/`Finalizado`; toast de sucesso com número CMD
- [X] T023 [US3] Integrar `<CriarComandaButton>` em `features/appointments/components/appointment-details-content.tsx` — passar `appointmentId`, `status` e `existingComandaId` (buscar via hook/prop)
- [X] T024 [US3] Atualizar `features/appointments/index.ts` — exportar `CriarComandaButton`

**Checkpoint**: US3 completa — fluxo de criação via agendamento funcional com guard de duplicidade.

---

## Phase 6: User Story 4 — Navegar pelo Kanban com Filtro de Data (Priority: P2)

**Goal**: Seletor de período funcional; kanban recarrega com comandas do período selecionado; botão "Esta semana" retorna ao padrão.

**Independent Test**: Carregar kanban (semana atual) → selecionar "Semana anterior" → cards mudam → clicar "Esta semana" → volta ao estado inicial.

### Implementation

- [X] T025 [US4] Implementar `features/comandas/components/period-selector.tsx` completo — opções: "Hoje", "Esta semana" (padrão), "Semana anterior", "Intervalo customizado" (date range picker com shadcn `Calendar`/`Popover`); recebe `ComandasPeriod` e callback `onPeriodChange`; formatar range com date-fns-tz no fuso do salão
- [X] T026 [US4] Atualizar `features/comandas/hooks/use-comandas-board.ts` — aceitar `ComandasPeriod` como parâmetro; chave de cache inclui `[period.start, period.end]` para invalidação correta
- [X] T027 [US4] Atualizar `features/comandas/components/comandas-page.tsx` — adicionar estado `selectedPeriod` (padrão: semana atual); conectar `PeriodSelector` → `useComandasBoard` → `KpiCards` + `ComandasKanban`

**Checkpoint**: US4 completa — filtro de período funcional no kanban.

---

## Phase 7: User Story 5 — Visualizar e Interagir com Card de Comanda (Priority: P3)

**Goal**: Clicar num card abre detalhe com edição e botões de status; arrastar card entre colunas atualiza status.

**Independent Test**: Clicar em card → ver detalhe com campos editáveis → salvar alteração → card atualizado. Arrastar card para outra coluna → status persiste.

### Implementation

- [X] T028 [P] [US5] Criar `features/comandas/actions/update-comanda-status.ts` — Server Action com `UpdateComandaStatusSchema`; valida transições válidas; bloqueia reversão de `finalizada`; retorna flag `requiresPayment: true` ao mover para `finalizada` conforme `contracts/server-actions.md`
- [X] T029 [P] [US5] Criar `features/comandas/actions/update-comanda.ts` — Server Action com `UpdateComandaSchema`; bloqueia edição de comandas `finalizada`; atualiza `cashier_ticket_items` (remove e reinserere quando `serviceIds` fornecido) conforme `contracts/server-actions.md`
- [X] T030 [P] [US5] Criar `features/comandas/hooks/use-update-comanda-status.ts` — React Query mutation; optimistic update no board; reverte card à coluna original em caso de erro com toast de erro
- [X] T031 [P] [US5] Criar `features/comandas/hooks/use-update-comanda.ts` — React Query mutation; invalida query `comandas-board` no `onSuccess`
- [X] T032 [US5] Criar `features/comandas/components/comanda-detail-dialog.tsx` — modal com: dados completos da comanda, campos editáveis (cliente, serviços, profissional) quando status ≠ `finalizada`, botões de avanço de status, seção somente leitura para comandas `finalizada`; integra `useUpdateComanda` e `useUpdateComandaStatus`
- [X] T033 [US5] Adicionar drag-and-drop em `features/comandas/components/comandas-kanban.tsx` — usar `@dnd-kit/core` (`DndContext`, `DragOverlay`) e `@dnd-kit/sortable`; mover card chama `useUpdateComandaStatus`; desabilitado em mobile (< 768px, detectado via `useMediaQuery` ou CSS `pointer: coarse`); acessibilidade com teclado via `KeyboardSensor` do @dnd-kit
- [X] T034 [US5] Atualizar `features/comandas/components/comanda-card.tsx` — adicionar `onClick` que abre `<ComandaDetailDialog>`; passar `useSortable` hook do @dnd-kit para habilitar drag no desktop

**Checkpoint**: US5 completa — detalhe, edição e drag-and-drop funcionais.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Responsividade, testes RLS, limpeza de código legado.

- [X] T035 [P] Validar responsividade da tela `/comandas` em 320px, 768px e 1024px+ seguindo `lumy-design-system/project/RESPONSIVIDADE.md` — kanban empilhado no mobile, scroll horizontal no tablet, 3 colunas no desktop; tocar em todos os itens do checklist da spec
- [X] T036 Escrever e executar testes RLS para `cashier_tickets` — verificar que `createComanda` e `updateComandaStatus` respeitam isolamento por `salon_id` (obrigatório pela Constitution §II); adicionar ao PR
- [X] T037 [P] Atualizar `features/comandas/index.ts` — garantir que todos os componentes e hooks públicos estão exportados; remover exports de `features/recepcao/index.ts` e `features/commands/index.ts` que foram absorvidos pela nova feature (verificar dependências antes de remover)
- [X] T038 Executar checklist do `quickstart.md` — validar fluxo completo manualmente: criar comanda manual, criar via agendamento, arrastar card, editar detalhe, filtrar por período

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende de Phase 1 — **bloqueia todas as user stories**
- **US1 (Phase 3)**: Depende de Phase 2 — entrega o MVP
- **US2 (Phase 4)**: Depende de Phase 2; integra com US1 (reutiliza `ComandasPage`)
- **US3 (Phase 5)**: Depende de Phase 2; independente de US1 e US2
- **US4 (Phase 6)**: Depende de US1 (reutiliza `PeriodSelector` stub e `useComandasBoard`)
- **US5 (Phase 7)**: Depende de US1 (reutiliza `ComandaCard` e `ComandasKanban`)
- **Polish (Phase 8)**: Depende de todas as user stories desejadas

### User Story Dependencies

- **US1 (P1)**: Pode iniciar após Phase 2 — MVP mínimo
- **US2 (P1)**: Pode iniciar após Phase 2 — independente de US1 mas integra na mesma página
- **US3 (P2)**: Pode iniciar após Phase 2 — completamente independente
- **US4 (P2)**: Recomendado após US1 (reaproveita stub do PeriodSelector)
- **US5 (P3)**: Recomendado após US1 (reaproveita ComandaCard e ComandasKanban)

### Parallel Opportunities

- T003 + T004 podem rodar em paralelo (arquivos diferentes)
- T012 + T013 + T014 podem rodar em paralelo (Phase 3)
- T021 + T022 podem rodar em paralelo (Phase 5)
- T028 + T029 + T030 + T031 podem rodar em paralelo (Phase 7)
- T035 + T036 + T037 podem rodar em paralelo (Phase 8)

---

## Parallel Example: US1

```bash
# Rodar em paralelo após T013 (KpiCards pronto):
Task: "T012 - Create comanda-card.tsx"
Task: "T013 - Create comandas-kanban.tsx"
Task: "T014 - Create period-selector.tsx (stub)"
```

---

## Implementation Strategy

### MVP (US1 + US2 — apenas P1)

1. Completar Phase 1: Setup
2. Completar Phase 2: Foundational — rota `/comandas` acessível
3. Completar Phase 3 (US1): KPIs + kanban visível com dados reais
4. **VALIDAR**: `/comandas` funcional com dados da semana atual
5. Completar Phase 4 (US2): Criação manual de comanda
6. **VALIDAR**: Fluxo completo de criação + visualização no kanban

### Entrega Incremental

1. Setup + Foundational → Rota `/comandas` acessível (sidebar atualizado)
2. US1 → Kanban + KPIs visíveis → Demo
3. US2 → Criação manual → Demo
4. US3 → Criação via agendamento → Demo
5. US4 → Filtro de período → Demo
6. US5 → Detalhe + edição + drag-and-drop → Demo completo

---

## Notes

- `[P]` = arquivos diferentes, sem dependências incompletas
- `[Story]` mapeia tarefa à user story para rastreabilidade
- Cada user story entrega valor independentemente
- Não remover `features/recepcao/` e `features/commands/` até confirmar que não há outras dependências (verificar imports no codebase antes do T037)
- Valores monetários sempre em centavos no banco; formatar para R$ apenas no display
- Datas sempre em UTC no banco; usar `date-fns-tz` com fuso do salão para exibição
