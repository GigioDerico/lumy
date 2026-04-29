# Tasks: Calcular Comissão de Funcionário (040)

**Input**: Design documents from `specs/040-finance-employee-commissions/`
**Prerequisites**: plan.md ✓, spec.md ✓

**Contexto**: Feature de leitura financeira com endpoint `GET /api/finance/commissions/:employee_id`, filtros de período (`from`, `to`, `period`) e cálculo de comissão + vales. A estratégia definida no plano é centralizar a agregação em função SQL (`rpc`) e expor resposta pronta via Route Handler com validação de auth/role/multi-tenant.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências diretas)
- **[Story]**: User story correspondente (US1, US2, US3)

---

## Phase 1: Setup (Leitura de Contexto)

**Purpose**: alinhar implementação com padrões já existentes no projeto.

- [X] T001 Ler `app/api/payments/route.ts` e `app/api/cashier/summary-today/route.ts` para reaproveitar padrão de autenticação/autorização e mapeamento de erros
- [X] T002 Ler `supabase/migrations/033_create_commissions_and_payments.sql`, `037_create_cashier_day_sources.sql` e `038_create_get_cashier_summary_today_fn.sql` para confirmar estruturas/estilo de funções SQL financeiras
- [X] T003 Ler `features/commands/hooks/*` e `features/dashboard/hooks/use-dashboard-metrics.ts` para padronizar hook de consulta no novo módulo `features/finance`

---

## Phase 2: Foundational — SQL de agregação (Bloqueante)

**Purpose**: disponibilizar função de cálculo centralizada no banco.

**⚠️ CRÍTICO**: API e hook não devem começar sem essa phase pronta.

- [X] T004 Criar `supabase/migrations/039_create_get_employee_commission_summary_fn.sql` com `public.get_employee_commission_summary(p_salon_id uuid, p_employee_public_id integer, p_from date, p_to date, p_period text) RETURNS jsonb` em `SECURITY DEFINER`
- [X] T005 Na função SQL, resolver período efetivo (`from/to` prevalece; senão derivar de `period`; senão histórico completo) com referência temporal `America/Sao_Paulo`
- [X] T006 Na função SQL, calcular agregações por serviço com base em `cashier_ticket_items + services + cashier_tickets` (somente `ct.is_paid=true`, `cti.deleted_at IS NULL`) e calcular `total_commission`, `services_count`, `breakdown_by_service`
- [X] T007 Na função SQL, calcular `advances_approved` e `advances_pending` em `employee_advances`, derivar `net_amount_due`, retornar `paid=false` e `calculated_at` UTC no payload
- [X] T008 Aplicar migrations (`supabase db push`) e validar execução da função para casos: com dados, sem dados, funcionário inexistente/no outro salão

**Checkpoint**: RPC `get_employee_commission_summary` funcional e validada no banco.

---

## Phase 3: User Story 1 — Comissão consolidada do funcionário (Priority: P1) 🎯 MVP

**Goal**: entregar endpoint com total de comissão, vales e valor líquido por período.

**Independent Test**: chamar `GET /api/finance/commissions/:employee_id` autenticado como `admin`/`receptionist` e validar `200` com campos principais (`total_commission`, `advances_approved`, `net_amount_due`).

### Implementation for User Story 1

- [X] T009 [US1] Criar `features/finance/types.ts` com tipos do contrato (`EmployeeCommissionSummaryResponse`, `CommissionPeriod`, `CommissionBreakdownItem`)
- [X] T010 [US1] Criar `app/api/finance/commissions/[employee_id]/route.ts` com `GET`, validação de path/query por Zod e padrão de auth com `createServerClient` + `createServiceRoleClient`
- [X] T011 [US1] No handler, autorizar somente `admin`/`receptionist`, mapear 401/403 e chamar RPC `get_employee_commission_summary` com `p_salon_id`, `p_employee_public_id`, `p_from`, `p_to`, `p_period`
- [X] T012 [US1] No handler, converter valores monetários de centavos para reais, retornar payload 200 no contrato e mapear erros (`validation_error`, `not_found`, `internal_error`)
- [X] T013 [US1] Criar `features/finance/hooks/use-employee-commissions.ts` com `useQuery` para o endpoint, suportando filtros opcionais
- [X] T014 [US1] Criar `features/finance/index.ts` exportando hook e tipos

**Checkpoint**: US1 funcional e consumível por frontend.

---

## Phase 4: User Story 2 — Breakdown por serviço (Priority: P1)

**Goal**: garantir detalhamento auditável da comissão por serviço.

**Independent Test**: validar `breakdown_by_service` com serviços distintos e conferir soma vs `total_commission`.

### Implementation for User Story 2

- [X] T015 [US2] Garantir no SQL agrupamento por serviço com campos `service_id`, `service_name`, `count`, `total_value`, `commission_rate`, `commission_earned`
- [X] T016 [US2] Garantir exclusão de itens soft-deletados e de comandas não pagas em todos os agregados
- [X] T017 [US2] Garantir consistência matemática: soma de `commission_earned` no breakdown igual a `total_commission` no retorno

**Checkpoint**: US2 funcional com detalhamento íntegro e auditável.

---

## Phase 5: User Story 3 — Filtros de período e validações (Priority: P1)

**Goal**: aplicar regras de período com validação robusta de entrada.

**Independent Test**: chamadas com `from/to`, com `period`, e inválidas (`from>to`, formato inválido, `period` inválido).

### Implementation for User Story 3

- [X] T018 [US3] Implementar validação Zod de query (`from`, `to`, `period`) e regra de precedência (`from/to` sobre `period`) no Route Handler
- [X] T019 [US3] Mapear erros de validação para 400 sem cálculo parcial
- [X] T020 [US3] Garantir isolamento multi-tenant: `employee_id` de outro salão retorna `not_found`
- [X] T021 [US3] Garantir retorno padrão `paid=false` nesta versão e documentar limitação no contrato/quickstart

**Checkpoint**: US3 funcional com filtros e segurança de acesso consolidados.

---

## Phase 6: Polish & Validação Final

**Purpose**: documentação e validação de ponta a ponta.

- [X] T022 [P] Criar `specs/040-finance-employee-commissions/contracts/api.md` com contrato completo de request/query/errors
- [X] T023 [P] Criar `specs/040-finance-employee-commissions/quickstart.md` com cenários de validação (sem dados, com dados, períodos, erros)
- [X] T024 [P] Executar `npm run lint` e corrigir problemas introduzidos pela feature
- [X] T025 [P] Executar `npm run build` e corrigir regressões de tipagem/build
- [ ] T026 Executar validação manual do quickstart e registrar pendências

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: sem dependências
- **Phase 2 (Foundational)**: depende de Phase 1 e bloqueia todas as user stories
- **Phase 3 (US1)**: depende de Phase 2
- **Phase 4 (US2)**: depende de Phase 2 + endpoint base da US1
- **Phase 5 (US3)**: depende de Phase 3 e integra regras da US2
- **Phase 6 (Polish)**: depende das user stories concluídas

### Within Each Phase

- Phase 2: T004 → T005 → T006/T007 [P] → T008
- Phase 3: T009 → T010 → T011 → T012 → T013/T014 [P]
- Phase 4: T015 → T016 → T017
- Phase 5: T018 → T019 → T020/T021 [P]

### Parallel Opportunities

- T006 e T007 podem rodar em paralelo após definição da assinatura da função (T004/T005)
- T013 e T014 podem rodar em paralelo após estabilização do contrato no handler (T012)
- T022, T023, T024 e T025 podem rodar em paralelo na fase final

---

## Implementation Strategy

### MVP First (US1)

1. Finalizar Setup e Foundational
2. Entregar endpoint + tipos + hook da US1
3. Validar cenário principal de cálculo consolidado
4. Avançar para breakdown e filtros avançados

### Incremental Delivery

1. SQL/RPC de cálculo (Phase 2)
2. API + módulo `features/finance` (Phase 3)
3. Breakdown por serviço (Phase 4)
4. Hardening de filtros/segurança (Phase 5)
5. Docs + lint/build + validação final (Phase 6)

---

## Notes

- `employee_id` da rota é `employees.public_id` (numérico), não UUID
- O cálculo financeiro no banco usa centavos; API converte para reais
- `paid` permanece `false` até existir fluxo dedicado de quitação de comissão por período
