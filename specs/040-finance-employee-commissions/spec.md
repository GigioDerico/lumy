# Feature Specification: Calcular Comissão de Funcionário

**Feature Branch**: `040-finance-employee-commissions`  
**Created**: 2026-04-24  
**Status**: Draft  
**Input**: User description: "Função #38: Calcular Comissão de Funcionário — GET /api/finance/commissions/:employee_id"

## Clarifications

### Session 2026-04-24

- Q: Quais papéis podem consultar `GET /api/finance/commissions/:employee_id`? → A: `admin` e `receptionist`, mantendo padrão operacional dos endpoints de caixa/financeiro no projeto.
- Q: O `employee_id` da rota representa UUID interno ou ID público? → A: ID público numérico (`employees.public_id`) no contrato da API.
- Q: Qual regra para conflito entre filtros `from/to` e `period`? → A: `from/to` prevalece quando ambos existem; `period` só é usado quando `from/to` não for informado.
- Q: Qual referência de data para filtros por dia/semana/mês? → A: Timezone de negócio `America/Sao_Paulo`, consistente com agregações financeiras já existentes.
- Q: Como preencher o campo `paid` sem uma entidade de quitação de comissão por período? → A: nesta versão, retornar `false` por padrão (campo reservado para evolução futura).

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Gestor consulta comissão consolidada do funcionário (Priority: P1)

Um usuário autenticado do módulo financeiro consulta o total de comissão de um funcionário em um período e recebe também o total líquido devido após desconto de vales aprovados.

**Why this priority**: É o objetivo principal da função #38 e base para fechamento financeiro e repasse ao funcionário.

**Independent Test**: Chamar `GET /api/finance/commissions/:employee_id` para funcionário com serviços pagos no período e validar campos `total_commission`, `advances_approved`, `net_amount_due`.

**Acceptance Scenarios**:

1. **Given** funcionário com serviços pagos no período, **When** o endpoint é chamado com intervalo válido, **Then** retorna 200 com `employee_id`, `employee_name`, `period`, `total_commission`, `services_count`, `advances_approved`, `advances_pending`, `net_amount_due`, `paid`, `calculated_at`.
2. **Given** funcionário sem serviços pagos no período, **When** o endpoint é chamado, **Then** retorna 200 com totais monetários zero e `breakdown_by_service: []`.
3. **Given** funcionário com vales aprovados no período, **When** o endpoint é chamado, **Then** `net_amount_due = total_commission - advances_approved`.

---

### User Story 2 — Financeiro visualiza detalhamento por serviço (Priority: P1)

O endpoint deve retornar a composição da comissão por serviço executado, incluindo quantidade, valor total do serviço, percentual de comissão e comissão gerada por item de serviço.

**Why this priority**: Sem detalhamento, o cálculo não é auditável e não permite conferência em caso de divergência.

**Independent Test**: Com funcionário que executou múltiplos serviços com percentuais diferentes, validar o array `breakdown_by_service`.

**Acceptance Scenarios**:

1. **Given** serviços diferentes no período, **When** o cálculo é executado, **Then** cada serviço aparece em `breakdown_by_service` com `service_id`, `service_name`, `count`, `total_value`, `commission_rate`, `commission_earned`.
2. **Given** itens soft-deletados em `cashier_ticket_items`, **When** o cálculo é executado, **Then** esses itens não entram no total nem no breakdown.
3. **Given** comandas não pagas, **When** o cálculo é executado, **Then** seus itens não entram no cálculo de comissão.

---

### User Story 3 — Sistema aplica filtros de período e validações (Priority: P1)

A API aceita filtros opcionais (`from`, `to`, `period`) e valida entradas inválidas, mantendo resposta estável.

**Why this priority**: Garante uso operacional diário, semanal e mensal sem consultas manuais adicionais no banco.

**Independent Test**: Validar chamadas com `from/to`, apenas `period` e entradas inválidas (datas malformadas, `from > to`, `employee_id` inválido).

**Acceptance Scenarios**:

1. **Given** `from` e `to` válidos, **When** o endpoint é chamado, **Then** a consulta considera apenas comandas pagas entre essas datas.
2. **Given** `period=month` e sem `from/to`, **When** o endpoint é chamado, **Then** o intervalo utilizado corresponde ao mês corrente.
3. **Given** datas inválidas ou `from > to`, **When** o endpoint é chamado, **Then** retorna erro de validação sem cálculo parcial.
4. **Given** `employee_id` inexistente no salão do usuário, **When** o endpoint é chamado, **Then** retorna erro de não encontrado.

---

### Edge Cases

- `employee_id` não numérico ou menor que 1 retorna erro de validação.
- `from` ou `to` fora do formato `YYYY-MM-DD` retorna erro de validação.
- `from > to` retorna erro de validação.
- `period` fora de `day|week|month` retorna erro de validação.
- `employee_id` de outro salão não pode ser consultado (isolamento multi-tenant).
- Quando houver `period` e também `from/to`, `from/to` prevalece para evitar ambiguidade.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE expor `GET /api/finance/commissions/:employee_id`.
- **FR-002**: O endpoint DEVE exigir autenticação JWT válida.
- **FR-002a**: Apenas usuários com papel `admin` ou `receptionist` PODEM acessar o endpoint.
- **FR-003**: O sistema DEVE validar `employee_id` como inteiro positivo.
- **FR-004**: O endpoint DEVE aceitar query params opcionais: `from`, `to`, `period`.
- **FR-005**: O sistema DEVE validar `from` e `to` no formato `YYYY-MM-DD`.
- **FR-006**: O sistema DEVE validar `period` no domínio `day|week|month`.
- **FR-007**: O sistema DEVE usar `from/to` quando ambos forem fornecidos; caso contrário, DEVE derivar período por `period`; se nenhum filtro existir, DEVE considerar todo histórico (default: tudo).
- **FR-008**: O cálculo DEVE considerar apenas comandas pagas (`cashier_tickets.is_paid = true`) e itens ativos (`cashier_ticket_items.deleted_at IS NULL`).
- **FR-009**: O cálculo DEVE agregar comissões por serviço usando `commission = service_price * (commission_rate / 100)`.
- **FR-010**: O sistema DEVE retornar `total_commission` como soma de todas as comissões do período.
- **FR-011**: O sistema DEVE retornar `services_count` como total de itens/serviços que entraram no cálculo.
- **FR-012**: O sistema DEVE retornar `breakdown_by_service` com agregação por serviço.
- **FR-013**: O sistema DEVE calcular e retornar `advances_approved` e `advances_pending` do funcionário no período.
- **FR-014**: O sistema DEVE calcular `net_amount_due = total_commission - advances_approved`.
- **FR-015**: O sistema DEVE retornar `period.from` e `period.to` efetivamente usados no cálculo.
- **FR-016**: O sistema DEVE retornar `calculated_at` em formato ISO 8601 UTC.
- **FR-017**: O endpoint DEVE respeitar isolamento por `salon_id` em todas as consultas.
- **FR-018**: Requisições sem autenticação DEVEM retornar 401.
- **FR-019**: Requisições autenticadas sem permissão DEVEM retornar 403.

### Key Entities *(include if feature involves data)*

- **Funcionário (`employee`)**: Profissional alvo do cálculo, identificado no contrato por `employee_id`.
- **Item de Comanda (`cashier_ticket_item`)**: Origem dos serviços executados e seus valores.
- **Comanda (`cashier_ticket`)**: Define se a venda foi paga e se entra no cálculo de comissão.
- **Serviço (`service`)**: Fornece `commission_rate` para cálculo por item.
- **Adiantamento (`employee_advance`)**: Fonte de desconto/controle (`approved` e `pending`) para `net_amount_due`.
- **Resumo de Comissão (`employee_commission_summary`)**: Projeção de leitura com totais, breakdown e valores líquidos por período.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das chamadas válidas retornam 200 com payload completo do contrato.
- **SC-002**: Em 100% dos casos, `net_amount_due` é igual a `total_commission - advances_approved`.
- **SC-003**: Em 100% dos casos, `total_commission` coincide com a soma de `commission_earned` no `breakdown_by_service`.
- **SC-004**: 100% das requisições com filtros inválidos retornam erro de validação sem dados parciais.
- **SC-005**: 100% das consultas respeitam isolamento por salão (sem vazamento cross-tenant).

## Assumptions

- O `employee_id` do contrato representa o identificador público numérico do funcionário.
- Valores monetários são armazenados em centavos no banco e retornados em reais no payload.
- `period` é aplicado apenas quando `from/to` não forem informados.
- O campo `paid` reflete status de quitação da comissão do período e, na ausência de uma entidade de pagamento de comissão dedicada, permanece `false` nesta versão.
- As dependências (#1–5 e #35) já garantem infraestrutura base de autenticação, contexto de salão e dados de caixa necessários.
