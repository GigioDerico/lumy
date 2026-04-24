# Tasks: Listar Comissões (Todos) (041)

**Input**: Design documents from `specs/041-finance-commissions-summary/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependência direta)
- **[Story]**: User story correspondente (`US1`, `US2`, `US3`)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: alinhar implementação com padrões financeiros já existentes no repositório.

- [X] T001 Ler `app/api/finance/commissions/[employee_id]/route.ts` para reaproveitar padrão de autenticação, autorização e mapeamento de erros financeiros
- [X] T002 Ler `supabase/migrations/039_create_get_employee_commission_summary_fn.sql` para padronizar assinatura e envelope de retorno da nova RPC de resumo global
- [X] T003 Ler `features/finance/types.ts`, `features/finance/index.ts` e `features/finance/hooks/use-employee-commissions.ts` para estender módulo financeiro sem quebrar exports existentes

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: disponibilizar agregação multi-funcionário no banco antes da API.

**⚠️ CRÍTICO**: endpoint e hook dependem desta fase completa.

- [X] T004 Criar `supabase/migrations/040_create_get_commissions_summary_fn.sql` com `public.get_commissions_summary(p_salon_id uuid, p_from date, p_to date, p_period text) RETURNS jsonb`
- [X] T005 Implementar na função SQL a resolução de período efetivo (`from/to` > `period`; default `all`) com timezone `America/Sao_Paulo`
- [X] T006 Implementar na função SQL a agregação por funcionário ativo do salão (incluindo comissão zero), considerando somente comandas pagas e itens não deletados
- [X] T007 Implementar na função SQL cálculo de `advances` (`status='approved'` + `paid_at` no período), `net_due`, `total_commissions`, `total_paid=0`, `total_pending=total_commissions`
- [X] T008 Garantir na função SQL regra `period=week` como semana calendário segunda-domingo e retorno de erro para período inválido
- [X] T009 Aplicar migração com `supabase db push` e validar resposta da RPC para cenários: sem filtros, `period=week`, `from/to`, dados vazios

**Checkpoint**: RPC pronta e validada no banco.

---

## Phase 3: User Story 1 - Admin consulta resumo de comissões por funcionário (Priority: P1) 🎯 MVP

**Goal**: entregar endpoint que retorna a lista de todos os funcionários ativos com totais de comissão e agregados globais.

**Independent Test**: chamar `GET /api/finance/commissions-summary` como `admin` e validar `200` com `commissions`, `total_commissions`, `total_paid`, `total_pending`.

### Implementation for User Story 1

- [X] T010 [US1] Criar `app/api/finance/commissions-summary/route.ts` com handler `GET` usando `createServerClient` e `createServiceRoleClient`
- [X] T011 [US1] Implementar no handler a chamada da RPC `get_commissions_summary` com `p_salon_id` do perfil autenticado e filtros de query opcionais
- [X] T012 [US1] Mapear resposta `ok` para contrato HTTP 200 convertendo valores monetários de centavos para reais
- [X] T013 [P] [US1] Estender `features/finance/types.ts` com tipos `CommissionsSummaryResponse` e `CommissionSummaryItem`
- [X] T014 [P] [US1] Criar `features/finance/hooks/use-commissions-summary.ts` para consumo do endpoint com React Query
- [X] T015 [US1] Atualizar `features/finance/index.ts` exportando novos tipos e hook

**Checkpoint**: US1 funcional e testável isoladamente.

---

## Phase 4: User Story 2 - Admin filtra por período relativo ou intervalo explícito (Priority: P1)

**Goal**: aplicar corretamente filtros `period`, `from` e `to`, incluindo regra de precedência e semana calendário.

**Independent Test**: executar chamadas com `period=month`, `period=week`, `period=all`, e `from/to`, validando `from` e `to` efetivos no payload.

### Implementation for User Story 2

- [X] T016 [US2] Implementar validação Zod de query (`period: day|week|month|all`, `from`, `to`) em `app/api/finance/commissions-summary/route.ts`
- [X] T017 [US2] Implementar regra de precedência no handler (`from/to` sobre `period`) e encaminhamento correto para RPC
- [X] T018 [US2] Garantir no mapeamento da resposta que funcionários sem movimento retornem com valores zerados e `paid=false`
- [X] T019 [US2] Garantir retorno consistente de `total_paid=0` e `total_pending=total_commissions` no payload final

**Checkpoint**: US2 funcional e testável isoladamente.

---

## Phase 5: User Story 3 - Sistema protege acesso e valida parâmetros (Priority: P1)

**Goal**: restringir acesso ao `admin` e proteger o endpoint contra entradas inválidas.

**Independent Test**: validar chamadas sem JWT (`401`), com usuário não-admin (`403`), com query inválida (`400`).

### Implementation for User Story 3

- [X] T020 [US3] Implementar autorização por papel no handler permitindo somente `admin`
- [X] T021 [US3] Mapear falhas de autenticação/autorização para `401` e `403` em `app/api/finance/commissions-summary/route.ts`
- [X] T022 [US3] Mapear erros de validação de query e erro de período da RPC para `400` sem resposta parcial
- [X] T023 [US3] Garantir isolamento multi-tenant em todo fluxo (uso obrigatório de `salon_id` do perfil autenticado)

**Checkpoint**: US3 funcional e testável isoladamente.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: validação final, documentação e hardening de entrega.

- [X] T024 [P] Atualizar `specs/041-finance-commissions-summary/contracts/api.md` se houver ajuste final de status/campos após implementação
- [X] T025 [P] Atualizar `specs/041-finance-commissions-summary/quickstart.md` com exemplos finais que batam com implementação real
- [X] T026 Executar `npm run lint` e corrigir problemas introduzidos pela feature (sem alterar escopo não relacionado)
- [X] T027 Executar `npm run build` e corrigir regressões de tipagem/build introduzidas
- [ ] T028 Executar validação manual completa do `quickstart.md` e registrar pendências restantes

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: sem dependências
- **Phase 2 (Foundational)**: depende da Phase 1 e bloqueia todas as user stories
- **Phase 3 (US1)**: depende da Phase 2
- **Phase 4 (US2)**: depende da base da US1 + regras da Phase 2
- **Phase 5 (US3)**: depende da base da US1 e validações definidas na US2
- **Phase 6 (Polish)**: depende das user stories concluídas

### User Story Dependencies

- **US1 (P1)**: pode iniciar após Foundational
- **US2 (P1)**: depende da US1 para endpoint base, mas permanece testável de forma independente
- **US3 (P1)**: depende da US1 para fluxo base de autenticação e endpoint

### Within Each User Story

- Implementação de contrato/tipos antes de integração de hook
- Endpoint base antes de validações avançadas de filtro
- Autorização e mapeamento de erros antes da validação final de quickstart

### Parallel Opportunities

- T013 e T014 podem rodar em paralelo após estabilização do contrato base do endpoint
- T024 e T025 podem rodar em paralelo na fase de documentação final
- T026 e T027 podem rodar em paralelo na fase final de qualidade (se houver equipe)

---

## Parallel Example: User Story 1

```bash
# Em paralelo após endpoint base definido:
Task: "Estender features/finance/types.ts com tipos de summary global"
Task: "Criar features/finance/hooks/use-commissions-summary.ts com React Query"
```

---

## Implementation Strategy

### MVP First (US1 Only)

1. Completar Phase 1 (Setup)
2. Completar Phase 2 (Foundational SQL)
3. Completar Phase 3 (US1)
4. Validar endpoint em cenário principal e congelar MVP

### Incremental Delivery

1. Foundation SQL pronta e validada
2. Entregar US1 (resumo global funcional)
3. Adicionar US2 (filtros de período completos)
4. Adicionar US3 (hardening de auth e validação)
5. Finalizar com phase de polish

### Parallel Team Strategy

1. Time fecha Setup + Foundational junto
2. Após isso:
   - Dev A: endpoint e regras US1/US2
   - Dev B: módulo `features/finance` (tipos/hooks)
   - Dev C: validação, quickstart e qualidade final

---

## Notes

- `employee_id` no payload é `employees.public_id` (numérico), não UUID interno
- Cálculo monetário no banco permanece em centavos; conversão para reais acontece na API
- Nesta versão, por decisão de produto, `paid=false`, `total_paid=0` e `total_pending=total_commissions`
