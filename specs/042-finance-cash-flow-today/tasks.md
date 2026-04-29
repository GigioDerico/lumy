# Tasks: Fluxo de Caixa do Dia (042)

**Input**: Design documents from `specs/042-finance-cash-flow-today/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependência direta)
- **[Story]**: User story correspondente (`US1`, `US2`, `US3`)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: alinhar implementação com padrões financeiros já existentes no repositório.

- [X] T001 Ler `app/api/cashier/summary-today/route.ts` para reaproveitar padrão de autenticação/autorização e mapeamento de erros
- [X] T002 Ler `supabase/migrations/038_create_get_cashier_summary_today_fn.sql` para padronizar envelope/status de RPC financeira diária
- [X] T003 Ler `features/finance/types.ts`, `features/finance/index.ts` e `features/finance/hooks/use-commissions-summary.ts` para estender o módulo sem quebrar exports

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: disponibilizar agregação de fluxo diário no banco antes da API.

**⚠️ CRÍTICO**: endpoint e hook dependem desta fase completa.

- [X] T004 Criar `supabase/migrations/041_create_get_cash_flow_today_fn.sql` com `public.get_cash_flow_today(p_salon_id uuid) RETURNS jsonb`
- [X] T005 Implementar na função SQL o cálculo de entradas por método (`Dinheiro`, `PIX`, `Cartão`) com filtro `DATE(close_time)=CURRENT_DATE`, `is_paid=true` e `deleted_at IS NULL`
- [X] T006 Implementar na função SQL o cálculo de saídas (`vales_pagos` por `employee_advances.status='approved'` e `DATE(paid_at)=CURRENT_DATE`) e fixar `despesas=0`
- [X] T007 Implementar na função SQL `saidas.total`, `lucro_liquido`, `por_forma_pagamento.*.saida=0`, `saldo=entrada-saida`, `date` e `timestamp` no contrato
- [X] T008 Garantir na função SQL isolamento por `salon_id` em todas as agregações e retorno estável com zeros sem movimentação
- [X] T009 Aplicar migração com `supabase db push` e validar RPC para cenários do `specs/042-finance-cash-flow-today/quickstart.md`

**Checkpoint**: RPC pronta e validada no banco.

---

## Phase 3: User Story 1 - Admin visualiza fluxo diário consolidado (Priority: P1) 🎯 MVP

**Goal**: entregar endpoint com fluxo diário completo (`entradas`, `saidas`, `lucro_liquido`, `timestamp`).

**Independent Test**: chamar `GET /api/finance/cash-flow/today` como `admin`/`receptionist` e validar payload 200 completo.

### Implementation for User Story 1

- [X] T010 [US1] Criar `app/api/finance/cash-flow/today/route.ts` com handler `GET` usando `createServerClient` e `createServiceRoleClient`
- [X] T011 [US1] Implementar no handler autorização por `profiles.role` (`admin`/`receptionist`) e chamada da RPC `get_cash_flow_today`
- [X] T012 [US1] Mapear resposta da RPC para contrato HTTP convertendo centavos para reais e preservando estrutura de `entradas`/`saidas`
- [X] T013 [P] [US1] Estender `features/finance/types.ts` com tipos `CashFlowTodayResponse`, `CashFlowByPaymentMethod` e auxiliares
- [X] T014 [P] [US1] Criar `features/finance/hooks/use-cash-flow-today.ts` para consumo do endpoint via React Query
- [X] T015 [US1] Atualizar `features/finance/index.ts` exportando o novo hook e os tipos de cash flow

**Checkpoint**: US1 funcional e testável isoladamente.

---

## Phase 4: User Story 2 - Admin analisa saldo por forma de pagamento (Priority: P1)

**Goal**: garantir consistência de `por_forma_pagamento` por método com as regras clarificadas da versão.

**Independent Test**: validar `entrada`, `saida` e `saldo` de `dinheiro`, `pix`, `cartao`, incluindo métodos sem movimentação.

### Implementation for User Story 2

- [X] T016 [US2] Garantir no mapeamento do endpoint que `por_forma_pagamento` sempre contenha as três chaves (`dinheiro`, `pix`, `cartao`)
- [X] T017 [US2] Garantir no payload final a regra `por_forma_pagamento.*.saida=0` nesta versão
- [X] T018 [US2] Garantir cálculo consistente de `saldo=entrada-saida` para cada forma de pagamento
- [X] T019 [US2] Garantir consistência matemática global: `entradas.total` e `lucro_liquido` conforme regras do contrato

**Checkpoint**: US2 funcional e testável isoladamente.

---

## Phase 5: User Story 3 - Sistema valida acesso e isolamento de tenant (Priority: P1)

**Goal**: proteger o endpoint com autenticação/autorização corretas e isolamento por salão.

**Independent Test**: chamadas sem sessão (`401`), com role inválida (`403`) e validação de dados restritos ao `salon_id` do usuário.

### Implementation for User Story 3

- [X] T020 [US3] Implementar retorno `401` para ausência de sessão/autenticação em `app/api/finance/cash-flow/today/route.ts`
- [X] T021 [US3] Implementar retorno `403` para usuários fora dos papéis permitidos
- [X] T022 [US3] Garantir filtro de tenant por `salon_id` no fluxo completo da rota (chamada RPC com contexto do perfil autenticado)
- [X] T023 [US3] Mapear falhas inesperadas de banco/RPC para `500 internal_error` sem vazar detalhes internos

**Checkpoint**: US3 funcional e testável isoladamente.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: validação final, documentação e hardening de entrega.

- [X] T024 [P] Revisar/ajustar `specs/042-finance-cash-flow-today/contracts/api.md` para refletir implementação final
- [X] T025 [P] Revisar/ajustar `specs/042-finance-cash-flow-today/quickstart.md` com exemplos reais da implementação
- [X] T026 Executar `npm run lint` e corrigir apenas problemas introduzidos pela feature
- [X] T027 Executar `npm run build` e corrigir regressões de tipagem/build introduzidas
- [ ] T028 Executar validação manual completa dos cenários do quickstart e registrar pendências restantes

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: sem dependências
- **Phase 2 (Foundational)**: depende de Phase 1 e bloqueia todas as user stories
- **Phase 3 (US1)**: depende de Phase 2
- **Phase 4 (US2)**: depende da base da US1 + regras da Phase 2
- **Phase 5 (US3)**: depende da base da US1 e hardening de autorização
- **Phase 6 (Polish)**: depende das user stories concluídas

### User Story Dependencies

- **US1 (P1)**: pode iniciar após Foundational
- **US2 (P1)**: depende da base da US1, mas permanece testável de forma independente
- **US3 (P1)**: depende da base da US1 para autenticação/erro e contexto de tenant

### Within Each User Story

- Endpoint base antes de ajustes de consistência por método
- Tipos/hook podem evoluir em paralelo ao acabamento de contrato
- Hardening de erro/autorização após fluxo funcional principal

### Parallel Opportunities

- T013 e T014 podem rodar em paralelo após definição do contrato da rota
- T024 e T025 podem rodar em paralelo na fase final de documentação
- T026 e T027 podem rodar em paralelo na fase de qualidade final

---

## Parallel Example: User Story 1

```bash
# Em paralelo após o contrato base do endpoint:
Task: "Estender features/finance/types.ts com tipos de cash flow"
Task: "Criar features/finance/hooks/use-cash-flow-today.ts com React Query"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1 (Setup)
2. Completar Phase 2 (Foundational SQL)
3. Completar Phase 3 (US1)
4. Validar endpoint no cenário principal e congelar MVP

### Incremental Delivery

1. Foundation SQL pronta e validada
2. Entregar US1 (fluxo diário consolidado)
3. Adicionar US2 (consistência por forma de pagamento)
4. Adicionar US3 (hardening de segurança e isolamento)
5. Finalizar com polish

### Parallel Team Strategy

1. Time fecha Setup + Foundational junto
2. Após isso:
   - Dev A: endpoint e lógica de negócio US1/US2
   - Dev B: módulo `features/finance` (tipos/hooks)
   - Dev C: segurança/erros/documentação/validação final

---

## Notes

- `date` usa `CURRENT_DATE` do banco; `timestamp` usa instante UTC de cálculo
- Nesta versão, `saidas.despesas=0` e `por_forma_pagamento.*.saida=0`
- Cálculo monetário no banco em centavos; conversão para reais na borda da API
