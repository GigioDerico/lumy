# Feature Specification: Listar Comissões (Todos)

**Feature Branch**: `041-finance-commissions-summary`  
**Created**: 2026-04-24  
**Status**: Draft  
**Input**: User description: "Função #39: Listar Comissões (Todos) — GET /api/finance/commissions-summary"

## Clarifications

### Session 2026-04-24

- Q: Quem deve aparecer na listagem de `commissions` quando não houver comissão no período? → A: Todos os funcionários ativos, incluindo `total_commission = 0`.
- Q: Qual regra de `advances` para cálculo de `net_due`? → A: Somar apenas adiantamentos `approved` com `paid_at` dentro do período consultado.
- Q: Qual timezone deve reger os filtros de data (`day|week|month`, `from/to`)? → A: Timezone de negócio `America/Sao_Paulo`.
- Q: Como preencher `paid`, `total_paid` e `total_pending` sem entidade formal de quitação? → A: Nesta versão, `paid=false` para todos, `total_paid=0` e `total_pending=total_commissions`.
- Q: Como interpretar `period=week`? → A: Semana calendário atual de segunda a domingo em `America/Sao_Paulo`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Admin consulta resumo de comissões por funcionário (Priority: P1)

Um usuário com papel `admin` consulta o endpoint e recebe a listagem de todos os funcionários com comissão total, quantidade de serviços, adiantamentos e valor líquido devido.

**Why this priority**: É o objetivo central da função e habilita o fechamento financeiro de folha variável.

**Independent Test**: Chamar `GET /api/finance/commissions-summary` com período válido e validar o array `commissions` e os totais agregados.

**Acceptance Scenarios**:

1. **Given** usuário autenticado `admin`, **When** chama o endpoint com período válido, **Then** recebe 200 com `period`, `from`, `to`, `commissions`, `total_commissions`, `total_paid`, `total_pending`.
2. **Given** múltiplos funcionários com serviços pagos no período, **When** chama o endpoint, **Then** cada funcionário aparece com `employee_id`, `employee_name`, `total_commission`, `services_count`, `advances`, `net_due`, `paid`.
3. **Given** funcionário ativo sem serviços pagos no período, **When** chama o endpoint, **Then** ele aparece na lista com `total_commission=0`, `services_count=0`, `advances=0` e `net_due=0`.

---

### User Story 2 — Admin filtra por período relativo ou intervalo explícito (Priority: P1)

O endpoint aceita filtros por `period` (`day|week|month|all`) e também por intervalo explícito (`from`/`to`) para análises rápidas e auditoria detalhada.

**Why this priority**: Sem filtros de período, o endpoint não atende uso diário, semanal e mensal do financeiro.

**Independent Test**: Executar chamadas separadas com `period`, com `from/to` e sem filtros, verificando período efetivo retornado no payload.

**Acceptance Scenarios**:

1. **Given** `period=month` e sem datas explícitas, **When** consulta o endpoint, **Then** o cálculo considera o mês corrente.
2. **Given** `from` e `to` válidos, **When** consulta o endpoint, **Then** o cálculo usa exatamente o intervalo informado.
3. **Given** `period=all`, **When** consulta o endpoint, **Then** o cálculo considera histórico completo conforme regra de negócio.
4. **Given** `period=week`, **When** consulta o endpoint, **Then** o cálculo considera a semana calendário corrente (segunda a domingo).

---

### User Story 3 — Sistema protege acesso e valida parâmetros (Priority: P1)

Somente `admin` pode acessar o endpoint, e parâmetros inválidos devem retornar erro de validação sem dados parciais.

**Why this priority**: O endpoint expõe dados financeiros sensíveis e precisa de controle estrito de acesso e consistência.

**Independent Test**: Validar chamadas sem JWT, com perfil não-admin e com filtros inválidos.

**Acceptance Scenarios**:

1. **Given** requisição sem JWT, **When** chama o endpoint, **Then** retorna 401.
2. **Given** usuário autenticado sem papel `admin`, **When** chama o endpoint, **Then** retorna 403.
3. **Given** `from`/`to` inválidos ou `from > to`, **When** chama o endpoint, **Then** retorna erro de validação.
4. **Given** `period` fora do domínio permitido, **When** chama o endpoint, **Then** retorna erro de validação.

---

### Edge Cases

- `period` informado como valor não suportado deve retornar erro de validação.
- Apenas um entre `from` ou `to` informado deve retornar erro de validação.
- `from > to` deve retornar erro de validação.
- `period=week` em virada de mês deve respeitar os limites de segunda a domingo, mesmo atravessando meses.
- Não havendo comissões no período, o endpoint deve retornar 200 com todos os funcionários ativos em `commissions`, com valores zerados.
- Itens com `deleted_at IS NOT NULL` não devem participar dos cálculos.
- Vendas não pagas (`ct.is_paid = false`) não devem participar dos cálculos.
- Adiantamentos `approved` fora do período não devem reduzir `net_due` do período atual.
- O endpoint deve respeitar isolamento por `salon_id` em todas as agregações.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE expor `GET /api/finance/commissions-summary`.
- **FR-002**: O endpoint DEVE exigir autenticação JWT válida.
- **FR-003**: Apenas usuários com papel `admin` PODEM acessar o endpoint.
- **FR-004**: O endpoint DEVE aceitar query params opcionais `period`, `from`, `to`.
- **FR-005**: O sistema DEVE validar `period` no domínio `day|week|month|all`.
- **FR-006**: O sistema DEVE validar `from` e `to` no formato `YYYY-MM-DD`.
- **FR-007**: Quando `from` e `to` forem informados, o sistema DEVE priorizar esse intervalo sobre `period`.
- **FR-008**: Quando apenas `period` for informado, o sistema DEVE derivar `from/to` com base no período solicitado.
- **FR-009**: Quando nenhum filtro for informado, o sistema DEVE aplicar a regra padrão de período (histórico completo, equivalente a `all`).
- **FR-009a**: O cálculo de período e filtros de data DEVE usar a referência temporal `America/Sao_Paulo`.
- **FR-009b**: Para `period=week`, o sistema DEVE usar a semana calendário corrente de segunda a domingo.
- **FR-010**: O cálculo DEVE considerar somente comandas pagas (`ct.is_paid = true`) e itens ativos (`cti.deleted_at IS NULL`).
- **FR-011**: O sistema DEVE agregar por funcionário retornando `employee_id`, `employee_name`, `total_commission` e `services_count`.
- **FR-011a**: O sistema DEVE incluir todos os funcionários ativos do salão na resposta, mesmo quando `total_commission = 0` no período.
- **FR-012**: O sistema DEVE calcular `advances` por funcionário somando apenas `employee_advances` com `status='approved'` e `paid_at` dentro do período efetivo da consulta.
- **FR-013**: O sistema DEVE calcular `net_due = total_commission - advances`.
- **FR-014**: Nesta versão, o sistema DEVE retornar `paid=false` para todos os funcionários.
- **FR-015**: O sistema DEVE retornar totais agregados: `total_commissions`, `total_paid`, `total_pending`.
- **FR-015a**: Nesta versão, o sistema DEVE retornar `total_paid=0` e `total_pending=total_commissions`.
- **FR-016**: Em 200, a resposta DEVE seguir exatamente a estrutura contratada.
- **FR-017**: Requisições sem autenticação DEVEM retornar 401.
- **FR-018**: Requisições autenticadas sem permissão DEVEM retornar 403.
- **FR-019**: O endpoint DEVE garantir isolamento por `salon_id`.

### Key Entities *(include if feature involves data)*

- **Resumo de Comissões por Funcionário (`employee_commission_summary`)**: visão consolidada por funcionário no período, com totais e líquido devido.
- **Funcionário (`employee`)**: profissional do salão, identificado no contrato por `employee_id`.
- **Item de Comanda (`cashier_ticket_item`)**: base para cálculo de comissão por serviço executado.
- **Comanda (`cashier_ticket`)**: define elegibilidade por status de pagamento e data de fechamento.
- **Serviço (`service`)**: fornece a taxa de comissão (`commission_rate`) aplicada ao item.
- **Adiantamento (`employee_advance`)**: representa descontos sobre a comissão líquida (`advances`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das chamadas válidas retornam 200 com payload no contrato.
- **SC-002**: Em 100% dos casos, `net_due` por funcionário é igual a `total_commission - advances`.
- **SC-003**: Em 100% dos casos, `total_commissions` é igual à soma de `total_commission` dos itens de `commissions`.
- **SC-004**: Em 100% dos casos, `total_pending` é consistente com a regra de pagamento aplicada (`total_commissions - total_paid`).
- **SC-005**: 100% das requisições com filtros inválidos retornam erro de validação sem dados parciais.

## Assumptions

- O endpoint pertence ao módulo financeiro e utiliza o mesmo contexto multi-tenant por `salon_id` das demais rotas.
- O `employee_id` retornado no contrato representa o identificador público utilizado nas APIs externas.
- A referência temporal para `day|week|month` e `from/to` é `America/Sao_Paulo`.
- Na ausência de entidade dedicada de quitação por período, o campo `paid` retorna `false`.
- Nesta versão, `total_paid=0` e `total_pending=total_commissions` até existir fluxo explícito de quitação por período.
