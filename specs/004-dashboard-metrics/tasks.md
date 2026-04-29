# Tasks: Dashboard Metrics

**Input**: Design documents from `specs/004-dashboard-metrics/`  
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/api.md ✅, quickstart.md ✅

**Testes**: Não solicitados na spec — não incluídos.

**Organização**: Por user story, habilitando MVP incremental e validação independente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos distintos, sem dependência de tarefa incompleta)
- **[Story]**: User story correspondente (US1–US4)

---

## Phase 1: Setup (Estrutura base)

**Objetivo**: Criar a estrutura de diretórios e tipos TypeScript antes de qualquer implementação.

- [x] T001 Criar estrutura de diretórios: `features/dashboard/hooks/`, `features/dashboard/components/`, `app/api/dashboard/metrics/`
- [x] T002 [P] Definir todos os tipos TypeScript em `features/dashboard/types.ts` — `DashboardMetrics`, `TopService`, `TodayAppointments`, `RevenueByPaymentMethod` (ver data-model.md)
- [x] T003 [P] Criar `components/shared/query-provider.tsx` como Client Component com `QueryClientProvider` do `@tanstack/react-query` e integrar em `app/layout.tsx` envolvendo `{children}`

---

## Phase 2: Foundational (Route Handler + Hook base)

**Objetivo**: Infraestrutura bloqueante — nenhuma user story pode ser completada sem esta fase.

**⚠️ CRÍTICO**: Completar antes de qualquer phase de user story.

- [x] T004 Implementar Route Handler completo em `app/api/dashboard/metrics/route.ts`:
  - Verificar sessão via `createServerClient()` → 401 se não autenticado
  - Buscar perfil via `createServiceRoleClient()` e verificar `role === 'admin'` + obter `salon_id` → 403 se não admin
  - Executar as 9 queries paralelas via `Promise.all()` com filtro `salon_id` (ver contracts/api.md para SQL completo)
  - Converter centavos → reais (`/ 100`) em todos os campos monetários
  - Retornar JSON tipado como `DashboardMetrics` com `generated_at: new Date().toISOString()`
  - Capturar qualquer erro em `try/catch` ao redor do `Promise.all` → retornar `{ error: 'internal_error' }` com status 500
  - Referência de timezone: `AT TIME ZONE 'America/Sao_Paulo'` em todas as queries com escopo temporal
  - **Nota**: Queries implementadas via `supabase.rpc('get_dashboard_metrics')` — migration em `supabase/migrations/005_get_dashboard_metrics.sql`
- [x] T005 Criar hook `useDashboardMetrics` em `features/dashboard/hooks/use-dashboard-metrics.ts`:
  - `useQuery({ queryKey: ['dashboard', 'metrics'], queryFn: fetch('/api/dashboard/metrics')..., staleTime: 60_000 })`
  - Lança `Error` se `response.ok === false`
  - Tipagem de retorno via `DashboardMetrics` de `../types`

**Checkpoint**: `curl http://localhost:3000/api/dashboard/metrics` deve retornar 401 sem cookie, 403 com cookie de não-admin, e 200 com todos os campos para admin.

---

## Phase 3: User Story 1 — Resumo Financeiro (Priority: P1) 🎯 MVP

**Objetivo**: Admin vê total de vendas, receita acumulada e receita por período no dashboard.

**Independent Test**: Acessar `/dashboard` com conta admin → cards "Atendimentos", "Receita", "Receita hoje", "Receita esta semana" exibem valores reais do banco (não hardcoded).

- [x] T006 [P] [US1] Criar componente `KpiCard` em `features/dashboard/components/kpi-card.tsx`:
  - Props: `title: string`, `value: string`, `icon: LucideIcon`, `trend?: string`, `subtitle?: string`
  - Layout: card `rounded-2xl border border-border/60 bg-card p-6 shadow-sm transition-shadow hover:shadow-md`
  - Ícone em `size-8 rounded-lg bg-primary/10 text-primary`
  - Valor em `text-3xl font-semibold tracking-tight`
  - Trend em `text-xs font-semibold text-[#16A34A]` com `ArrowUpRight` (Lucide) quando positivo
  - Label em `text-sm text-muted-foreground`
- [x] T007 [US1] Criar componente `MetricsGrid` em `features/dashboard/components/metrics-grid.tsx`:
  - Client Component (`"use client"`) que usa `useDashboardMetrics()`
  - Renderiza grid `grid gap-6 md:grid-cols-2 xl:grid-cols-4` com 4 `KpiCard`:
    - Atendimentos (`total_sales`, ícone `Scissors`)
    - Receita total (`total_revenue` formatado como `R$ X.XXX,XX`, ícone `Receipt`)
    - Receita hoje (`revenue_today`, ícone `TrendingUp`)
    - Receita este mês (`revenue_this_month`, ícone `Calendar`)
  - Loading state: 4 `Skeleton` `h-[120px] rounded-2xl` (shadcn/ui)
  - Error state: banner inline vermelho com mensagem "Não foi possível carregar as métricas." e botão "Tentar novamente" que chama `refetch()`
- [x] T008 [US1] Atualizar `app/(dashboard)/dashboard/page.tsx`:
  - Manter como Server Component
  - Substituir o array hardcoded de cards por `<MetricsGrid />` (Client Component importado de `features/dashboard`)
  - Manter header `<h1>Visão geral</h1>` e subtitle existentes

**Checkpoint**: `/dashboard` com admin exibe 4 KPI cards com dados reais. Com usuário não-admin o endpoint retorna 403 (page não quebra — exibe error state).

---

## Phase 4: User Story 2 — Receita por Método de Pagamento (Priority: P2)

**Objetivo**: Admin vê breakdown da receita do dia por dinheiro, PIX e cartão.

**Independent Test**: Card de receita por método exibe 3 linhas com valores do dia (ou `R$ 0,00` se não há transações).

- [x] T009 [P] [US2] Criar componente `RevenueByMethod` em `features/dashboard/components/revenue-by-method.tsx`:
  - Client Component que usa `useDashboardMetrics()`
  - Card `rounded-2xl border border-border/60 bg-card p-6 shadow-sm`
  - Título "Receita por forma de pagamento" + subtítulo "Hoje, " + data atual em `dd/MM`
  - Lista vertical com 3 linhas: Dinheiro (`Wallet`), PIX (`TrendingUp`), Cartão (`CreditCard`)
  - Cada linha: ícone `text-muted-foreground`, label, valor formatado em `R$` alinhado à direita
  - Separadores `border-b border-border/60 border-dashed` entre linhas (totals section style)
  - Loading: `Skeleton h-[160px] rounded-2xl`
- [x] T010 [US2] Adicionar seção `<RevenueByMethod />` em `app/(dashboard)/dashboard/page.tsx` abaixo do `<MetricsGrid />`

**Checkpoint**: Seção de receita por método exibe valores corretos para o dia atual em UTC-3.

---

## Phase 5: User Story 3 — Agendamentos do Dia (Priority: P2)

**Objetivo**: Admin acompanha em tempo real quantos agendamentos estão confirmados, pendentes e finalizados hoje.

**Independent Test**: Resumo de agendamentos mostra contadores corretos ao criar/finalizar agendamentos de teste.

- [x] T011 [P] [US3] Criar componente `AppointmentsSummary` em `features/dashboard/components/appointments-summary.tsx`:
  - Client Component que usa `useDashboardMetrics()`
  - Card `rounded-2xl border border-border/60 bg-card p-6 shadow-sm`
  - Título "Agendamentos de hoje" com ícone `Calendar`
  - Grid `grid grid-cols-2 gap-4` com 4 sub-cards `rounded-xl bg-muted/30 p-4`:
    - Total (número grande `text-2xl font-semibold`)
    - Confirmados (badge `bg-primary/10 text-primary rounded-full`)
    - Pendentes (badge `bg-amber-500/10 text-amber-600 rounded-full`)
    - Finalizados (badge `bg-emerald-500/10 text-emerald-700 rounded-full`)
  - Loading: `Skeleton h-[180px] rounded-2xl`
- [x] T012 [US3] Adicionar seção `<AppointmentsSummary />` em `app/(dashboard)/dashboard/page.tsx` ao lado ou abaixo de `<RevenueByMethod />` (layout de 2 colunas `md:grid-cols-2` para as seções secundárias)

**Checkpoint**: Grid de `<RevenueByMethod>` e `<AppointmentsSummary>` lado a lado no desktop. Todos os contadores refletem o estado real dos agendamentos do dia.

---

## Phase 6: User Story 4 — Serviços Mais Populares (Priority: P3)

**Objetivo**: Admin identifica os top 10 serviços por quantidade de realizações com receita gerada.

**Independent Test**: Tabela exibe até 10 linhas com nome do serviço, quantidade e receita, ordenados decrescentemente por count.

- [x] T013 [P] [US4] Criar componente `TopServicesTable` em `features/dashboard/components/top-services-table.tsx`:
  - Client Component que usa `useDashboardMetrics()`
  - Card `rounded-2xl border border-border/60 bg-card p-6 shadow-sm`
  - Título "Serviços mais populares" com subtítulo "Top 10 por atendimentos"
  - Tabela com colunas: **Serviço**, **Atendimentos**, **Receita**
  - Linhas: `hover:bg-muted/50`, divisores `border-b border-border/60`; zerada com empty state "Nenhum serviço registrado" (ícone `Scissors` em círculo dashed)
  - Receita em `R$`, count em número inteiro
  - Loading: `Skeleton h-[280px] rounded-2xl`
- [x] T014 [US4] Adicionar `<TopServicesTable />` em `app/(dashboard)/dashboard/page.tsx` abaixo das seções secundárias (largura total)

**Checkpoint**: Dashboard completo — 4 KPIs + receita por método + agendamentos do dia + top 10 serviços, todos com dados reais.

---

## Phase 7: Polish & Cross-Cutting

**Objetivo**: Finalização, exportações públicas e verificação do timestamp de geração.

- [x] T015 [P] Criar `features/dashboard/index.ts` exportando `MetricsGrid`, `RevenueByMethod`, `AppointmentsSummary`, `TopServicesTable`, `KpiCard`, `useDashboardMetrics` e todos os tipos de `./types`
- [x] T016 [P] Adicionar exibição do `generated_at` no footer do dashboard em `app/(dashboard)/dashboard/page.tsx`:
  - Texto `text-xs text-muted-foreground` → "Atualizado às HH:mm" formatado com `date-fns` em `pt-BR` e fuso `America/Sao_Paulo`
  - Visível apenas quando dados carregados (`!isLoading && !isError`)
- [x] T017 Validar implementação contra `specs/004-dashboard-metrics/quickstart.md`: testar 401 (sem auth), 403 (não-admin), 200 (admin), Promise.all com tabela ausente (deve retornar 500)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende de T001 (dirs) e T002 (types) — **bloqueia todas as user stories**
- **User Stories (Phases 3–6)**: Dependem de Phase 2 completa; podem rodar em paralelo se houver múltiplos devs
- **Polish (Phase 7)**: Depende de todas as user stories desejadas estarem completas

### User Story Dependencies

- **US1 (P1)**: Pode iniciar após Phase 2 — sem dependência de outras stories
- **US2 (P2)**: Pode iniciar após Phase 2 — independente de US1 (Route Handler já retorna o campo)
- **US3 (P2)**: Pode iniciar após Phase 2 — independente de US1/US2
- **US4 (P3)**: Pode iniciar após Phase 2 — independente das demais

### Within Each User Story

- Componente UI antes da integração na page
- Integração na page após componente funcional
- Verificar no browser antes de marcar a story completa

### Parallel Opportunities

- T002 + T003 (Phase 1) — arquivos diferentes
- T006 + T007 paralelos dentro de US1 — `kpi-card.tsx` e `metrics-grid.tsx` são independentes até T008
- T009 (US2) e T011 (US3) — paralelos entre si após Phase 2
- T013 (US4) — paralelo com US2/US3 após Phase 2
- T015 + T016 (Polish) — arquivos diferentes

---

## Parallel Example: Fase de Setup

```
Executor 1: T002 — features/dashboard/types.ts
Executor 2: T003 — components/shared/query-provider.tsx + app/layout.tsx
(T001 deve completar antes de ambos)
```

## Parallel Example: User Stories P2

```
Executor 1: T009 → T010 (US2 - revenue-by-method)
Executor 2: T011 → T012 (US3 - appointments-summary)
(Ambas podem iniciar após Phase 2 sem conflito)
```

---

## Implementation Strategy

### MVP First (US1 apenas — ~3h)

1. Phase 1: Setup (T001–T003)
2. Phase 2: Foundational (T004–T005) — **valide o endpoint antes de avançar**
3. Phase 3: US1 (T006–T008)
4. **PARAR e VALIDAR**: Dashboard exibe KPIs reais → deploy/demo

### Incremental Delivery

1. Setup + Foundational → endpoint validado
2. + US1 → MVP do dashboard (4 KPIs)
3. + US2 → receita por método
4. + US3 → agendamentos do dia
5. + US4 → top serviços
6. Polish → finished product

---

## Notes

- `[P]` = arquivos distintos, sem dependência de tarefa incompleta
- `[Story]` = rastreabilidade para user story do spec.md
- As queries SQL estão completas em `contracts/api.md` — copiar e adaptar
- Tokens de design Lumy em `quickstart.md` (seção "Design tokens obrigatórios")
- Valores monetários: banco em centavos, resposta JSON em reais (`cents / 100`)
- Timezone: sempre `America/Sao_Paulo` nas queries SQL, `date-fns-tz` no front
- Tables `appointments`, `cashier_tickets`, `services`, `customers` devem existir antes do teste E2E
