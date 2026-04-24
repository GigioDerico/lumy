# Tasks: Histórico de Caixa do Dia (039)

**Input**: Design documents from `specs/039-cashier-summary-today/`
**Prerequisites**: plan.md ✓, spec.md ✓

**Contexto**: Feature de leitura financeira diária com contrato fixo (`GET /api/cashier/summary-today`), exigindo autenticação/autorizações de caixa, agregação por método de pagamento, despesas do dia e cálculo de diferença. O schema atual do repositório não expõe explicitamente fontes para `cash_open`, `closed` e `employee_advances`; por isso as tarefas fundacionais incluem a base de dados necessária com migrações idempotentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências diretas)
- **[Story]**: User story correspondente (US1, US2, US3)

---

## Phase 1: Setup (Leitura de Contexto)

**Purpose**: Confirmar padrões técnicos existentes antes de codar.

- [X] T001 Ler `app/api/dashboard/metrics/route.ts` e `supabase/migrations/005_get_dashboard_metrics.sql` para reaproveitar padrão de agregação e conversão centavos→reais
- [X] T002 Ler `app/api/payments/route.ts` e `app/api/commands/open/route.ts` para reaproveitar padrão de autenticação, autorização (`admin`/`receptionist`) e mapeamento de erro
- [X] T003 Ler `features/commands/types.ts` e `features/commands/index.ts` para planejar inclusão do novo contrato e hook sem quebrar exports existentes

---

## Phase 2: Foundational — Schema & RPC (Bloqueante)

**Purpose**: Criar infraestrutura de dados e função SQL de resumo diário.

**⚠️ CRÍTICO**: Nenhuma tarefa de API/hook/UI começa antes desta phase.

- [X] T004 Criar `supabase/migrations/037_create_cashier_day_sources.sql` com estruturas de suporte ao resumo diário (idempotente com `IF NOT EXISTS`): `cashier_day_sessions` (ou equivalente canônico de abertura/fechamento diário) e `employee_advances` com `salon_id`, valores em centavos, status e timestamps necessários; incluir índices e RLS por `salon_id`
- [X] T005 Criar `supabase/migrations/038_create_get_cashier_summary_today_fn.sql` com função `public.get_cashier_summary_today(p_salon_id uuid) RETURNS jsonb` que agrega dados do dia corrente e retorna payload interno em centavos contendo: `date`, `cash_open`, `summary_cents`, `expenses_cents`, `expected_total_cents`, `actual_total_cents`, `difference_cents`, `closed`
- [X] T006 Na função SQL, normalizar métodos legados e atuais de pagamento para os campos canônicos de resposta (`dinheiro`, `pix`, `cartao`) aceitando variações (`dinheiro`/`Dinheiro`, `pix`/`PIX`, `cartao`/`Cartão`)
- [ ] T007 Aplicar migrations locais (`supabase db push` ou fluxo equivalente) e validar no banco que a função `get_cashier_summary_today` está criada e executável para um `p_salon_id` válido

**Checkpoint**: Base transacional + RPC de resumo diário disponíveis.

---

## Phase 3: User Story 1 — Consolidado financeiro do dia (Priority: P1) 🎯 MVP

**Goal**: Entregar endpoint funcional com payload completo da visão diária.

**Independent Test**: Chamar `GET /api/cashier/summary-today` autenticado como `admin`/`receptionist` e validar `200` com estrutura completa (`date`, `cash_open`, `summary`, `expenses`, `expected_total`, `actual_total`, `difference`, `closed`).

### Implementation for User Story 1

- [X] T008 [US1] Adicionar em `features/commands/types.ts` os tipos `CashierSummaryTodayResponse`, `CashOpenSummary`, `CashierPaymentSummary`, `CashierExpensesSummary` seguindo o contrato da spec
- [X] T009 [US1] Criar `app/api/cashier/summary-today/route.ts` com handler `GET` usando padrão de auth dos endpoints de caixa (`createServerClient` + `createServiceRoleClient`)
- [X] T010 [US1] No handler, autorizar apenas `admin` e `receptionist`; retornar `401` para sessão ausente/inválida e `403` para role não permitida
- [X] T011 [US1] No handler, chamar `adminClient.rpc("get_cashier_summary_today", { p_salon_id })`, converter todos os campos monetários de centavos para reais, montar payload final 200 e mapear falhas inesperadas para `500 internal_error`
- [X] T012 [US1] Criar `features/commands/hooks/use-cashier-summary-today.ts` com `useQuery` para consumir `GET /api/cashier/summary-today`
- [X] T013 [US1] Atualizar `features/commands/index.ts` exportando o novo hook e os tipos de resumo diário

**Checkpoint**: US1 funcional e consumível por frontend sem dependência de outras histórias.

---

## Phase 4: User Story 2 — Despesas e diferença do caixa (Priority: P1)

**Goal**: Garantir cálculo correto de despesas e totais líquidos.

**Independent Test**: Com dados de `employee_advances` aprovados no dia, validar no endpoint que `expenses.vales_paid`, `expenses.total_expenses`, `actual_total` e `difference` seguem as fórmulas da spec.

### Implementation for User Story 2

- [X] T014 [US2] Implementar na função `get_cashier_summary_today` a soma de vales do dia (`employee_advances.status='approved'` e `DATE(paid_at)=CURRENT_DATE`) em `expenses_cents.vales_paid`
- [X] T015 [US2] Implementar `other_expenses=0` nesta versão e derivar `total_expenses = vales_paid + other_expenses`
- [X] T016 [US2] Implementar no RPC as fórmulas: `expected_total_cents = summary.total`, `actual_total_cents = expected_total_cents - total_expenses_cents`, `difference_cents = actual_total_cents - expected_total_cents`
- [X] T017 [US2] Garantir defaults zero para todos os agregados quando não houver transações/despesas no dia

**Checkpoint**: US2 funcional com cálculo líquido consistente em todos os cenários de borda.

---

## Phase 5: User Story 3 — Segurança e isolamento multi-tenant (Priority: P1)

**Goal**: Impedir acesso indevido e vazamento entre salões.

**Independent Test**: Validar chamadas sem sessão (401), com role inválida (403) e com usuário de salão diferente sem vazamento de dados.

### Implementation for User Story 3

- [X] T018 [US3] Garantir filtro por `p_salon_id` em toda query da função SQL (`cashier_tickets`, `cashier_day_sessions`, `employee_advances`)
- [X] T019 [US3] Garantir políticas RLS de SELECT nas novas tabelas de suporte com base em `profiles.salon_id` e `is_active=true`
- [ ] T020 [US3] Validar manualmente rota para casos de segurança: sem token, role `professional`, e tenant divergente

**Checkpoint**: US3 funcional com isolamento por salão e autorização aderentes à spec.

---

## Phase 6: Polish & Validação Final

**Purpose**: Consolidar documentação operacional e qualidade do build.

- [X] T021 [P] Criar `specs/039-cashier-summary-today/contracts/api.md` documentando request/response e erros (`200`, `401`, `403`, `500`)
- [X] T022 [P] Criar `specs/039-cashier-summary-today/quickstart.md` com cenários manuais de validação (sem movimento, com movimento, com despesas, sem abertura, caixa fechado)
- [X] T023 [P] Executar `npm run lint` e corrigir regressões introduzidas pela feature
- [X] T024 [P] Executar `npm run build` e corrigir problemas de tipagem/build
- [ ] T025 Executar validação ponta a ponta dos cenários do `quickstart.md` e registrar pendências

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: sem dependências
- **Phase 2 (Foundational)**: depende de Phase 1; bloqueia US1/US2/US3
- **Phase 3 (US1)**: depende de Phase 2
- **Phase 4 (US2)**: depende de Phase 2 e integra com o endpoint da US1
- **Phase 5 (US3)**: depende de Phase 2 e valida endpoint pronto da US1
- **Phase 6 (Polish)**: depende das três histórias concluídas

### Within Each Phase

- Phase 2: T004 → T005 → T006 → T007 (sequencial)
- Phase 3: T008 → T009/T010 [parcial] → T011 → T012 → T013
- Phase 4: T014/T015 [P] → T016 → T017
- Phase 5: T018 → T019 → T020

### Parallel Opportunities

- T009 e T010 podem avançar em paralelo após definição de contrato (T008)
- T014 e T015 podem rodar em paralelo
- T021/T022/T023/T024 podem rodar em paralelo na fase final

---

## Implementation Strategy

### MVP First (US1)

1. Finalizar Setup + Foundational
2. Entregar endpoint + tipos + hook (US1)
3. Validar retorno 200 com contrato completo
4. Só então avançar para refinamentos de despesas/segurança

### Incremental Delivery

1. Infra de dados e função SQL (Phase 2)
2. API e consumo frontend (Phase 3)
3. Cálculo de despesas e fórmulas finais (Phase 4)
4. Hardening de segurança e isolamento (Phase 5)
5. Docs operacionais + lint/build + validação final (Phase 6)

---

## Notes

- Nesta base, o papel operacional de caixa está modelado como `receptionist` (não `cashier`)
- A função SQL deve manter dinheiro em centavos; a rota converte para reais na resposta
- Se já existir fonte canônica de abertura/fechamento diário no banco, reutilizar essa fonte no lugar de duplicar tabela, mantendo a migration idempotente
