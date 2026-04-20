# Feature Specification: Dashboard Metrics

**Feature Branch**: `004-dashboard-metrics`  
**Created**: 2026-04-20  
**Status**: Draft  
**Input**: Função #6 — GET /api/dashboard/metrics para admin

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visualizar Resumo Financeiro (Priority: P1)

Um administrador acessa o painel e precisa ter uma visão imediata do desempenho financeiro do negócio: total de vendas, receita acumulada e receita segmentada por período (hoje, semana e mês).

**Why this priority**: É a métrica mais crítica para decisões operacionais diárias do gestor do salão.

**Independent Test**: Pode ser testado de forma independente acessando o endpoint com um token de admin válido e verificando que os campos financeiros retornam valores numéricos corretos.

**Acceptance Scenarios**:

1. **Given** um admin autenticado, **When** acessa GET /api/dashboard/metrics, **Then** recebe `total_revenue`, `revenue_today`, `revenue_this_week` e `revenue_this_month` com valores monetários corretos.
2. **Given** nenhuma transação registrada, **When** admin acessa as métricas, **Then** os campos de receita retornam zero sem erros.
3. **Given** um usuário não-admin autenticado, **When** tenta acessar as métricas, **Then** recebe erro 403 Forbidden.

---

### User Story 2 - Consultar Receita por Método de Pagamento (Priority: P2)

O administrador precisa saber quanto foi recebido em dinheiro, PIX e cartão para controle de caixa e conciliação financeira.

**Why this priority**: Essencial para fechamento de caixa e controle de fluxo de pagamento.

**Independent Test**: Testar verificando que `revenue_by_payment_method` contém os métodos usados no dia com valores corretos.

**Acceptance Scenarios**:

1. **Given** transações com diferentes métodos de pagamento no dia, **When** admin acessa as métricas, **Then** `revenue_by_payment_method` lista cada método com o valor total correspondente.
2. **Given** nenhuma transação no dia, **When** admin acessa as métricas, **Then** `revenue_by_payment_method` retorna objeto vazio ou zerado.

---

### User Story 3 - Acompanhar Agendamentos do Dia (Priority: P2)

O administrador visualiza a situação dos agendamentos de hoje: quantos estão confirmados, pendentes e finalizados.

**Why this priority**: Permite ao gestor antecipar demanda e alocar recursos no dia.

**Independent Test**: Testar verificando que `today_appointments` reflete com precisão o estado real dos agendamentos do banco.

**Acceptance Scenarios**:

1. **Given** agendamentos com diferentes status no dia, **When** admin acessa as métricas, **Then** `today_appointments` retorna total, confirmados, pendentes e finalizados corretamente.
2. **Given** nenhum agendamento hoje, **When** admin acessa as métricas, **Then** todos os contadores em `today_appointments` retornam zero.

---

### User Story 4 - Ver Serviços Mais Populares (Priority: P3)

O administrador quer identificar quais serviços geram mais receita e têm maior demanda para planejar promoções e escala de equipe.

**Why this priority**: Informação estratégica, mas não operacional imediata.

**Independent Test**: Testar verificando que `top_services` retorna lista ordenada por contagem ou receita com nome, quantidade e valor.

**Acceptance Scenarios**:

1. **Given** histórico de serviços realizados, **When** admin acessa as métricas, **Then** `top_services` retorna lista com id, nome, count e revenue de cada serviço.
2. **Given** nenhum serviço realizado, **When** admin acessa as métricas, **Then** `top_services` retorna lista vazia.

---

### Edge Cases

- Se qualquer uma das queries paralelas falhar (ex.: timeout, indisponibilidade do banco), o endpoint retorna HTTP 500 e nenhum dado parcial é exposto.
- Como o sistema lida com dados inconsistentes (ex.: `cashier_tickets` com `deleted_at` preenchido mas `is_paid = true`)?
- O que ocorre se o token JWT estiver expirado ou inválido?
- Todas as métricas com escopo temporal ("hoje", "esta semana", "este mês") usam UTC-3 (Brasília) como referência de fuso horário.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sistema DEVE restringir o acesso ao endpoint exclusivamente a usuários com papel `admin`.
- **FR-002**: Sistema DEVE retornar o total de vendas finalizadas (appointments com status `Finalizado` e não deletados).
- **FR-003**: Sistema DEVE retornar a receita total acumulada de todos os caixas pagos e não deletados.
- **FR-004**: Sistema DEVE retornar contagem total de serviços ativos (não deletados).
- **FR-005**: Sistema DEVE retornar contagem total de clientes ativos (não deletados).
- **FR-006**: Sistema DEVE retornar receita segmentada por método de pagamento para o dia corrente.
- **FR-007**: Sistema DEVE retornar o resumo de agendamentos do dia corrente agrupados por status (total, confirmados, pendentes, finalizados).
- **FR-008**: Sistema DEVE retornar lista dos 10 serviços mais utilizados (top 10), ordenada por quantidade de realizações (`count`) de forma decrescente, incluindo receita gerada como campo auxiliar.
- **FR-009**: Sistema DEVE retornar receita do mês corrente, da semana corrente e do dia corrente.
- **FR-010**: Sistema DEVE executar todas as consultas de métricas em paralelo; se qualquer consulta falhar, toda a requisição DEVE retornar HTTP 500 sem expor dados parciais.
- **FR-011**: Sistema DEVE incluir o campo `generated_at` com o timestamp de geração da resposta.
- **FR-012**: Sistema DEVE retornar HTTP 403 para qualquer usuário autenticado que não tenha papel `admin`.
- **FR-013**: Sistema DEVE retornar HTTP 401 para requisições sem token de autenticação válido.

### Key Entities

- **Appointment**: Agendamento de serviço; possui status (`Finalizado`, `Confirmado`, `Pendente`) e soft delete via `deleted_at`.
- **CashierTicket**: Registro de pagamento de caixa; possui `total_amount`, `is_paid`, `payment_method`, `close_time` e soft delete via `deleted_at`.
- **Service**: Serviço oferecido pelo salão; possui soft delete via `deleted_at`.
- **Customer**: Cliente do salão; possui soft delete via `deleted_at`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O administrador recebe todas as métricas do dashboard em uma única requisição, sem necessidade de chamadas adicionais.
- **SC-002**: As métricas financeiras exibidas correspondem com 100% de precisão aos dados registrados no sistema.
- **SC-003**: Usuários sem papel admin recebem resposta de negação imediata, sem acesso a nenhum dado parcial.
- **SC-004**: Todas as métricas são calculadas considerando apenas registros ativos (não deletados logicamente).
- **SC-005**: A resposta inclui timestamp de geração, permitindo ao admin saber a atualidade dos dados apresentados.

## Clarifications

### Session 2026-04-20

- Q: Se uma query paralela falhar, o endpoint falha totalmente ou retorna dados parciais? → A: Falha total — retorna HTTP 500 se qualquer query falhar; nenhum dado parcial é exposto.
- Q: `top_services` deve ser ordenado por count ou por revenue? → A: Por `count` decrescente; `revenue` é campo auxiliar.
- Q: Qual o limite de itens em `top_services`? → A: Top 10 (máximo 10 itens).
- Q: Qual fuso horário usar para métricas temporais ("hoje", "esta semana", "este mês")? → A: UTC-3 (horário de Brasília), fixo.

## Assumptions

- O fuso horário para cálculo de "hoje", "esta semana" e "este mês" é UTC-3 (horário de Brasília), fixo, independente do timezone do servidor.
- O papel `admin` é determinado pelo campo `role` presente no JWT do usuário autenticado.
- `top_services` retorna no máximo 10 serviços (top 10) com pelo menos uma ocorrência, ordenados por `count` decrescente. `revenue` é campo auxiliar exibido mas não é critério de ordenação.
- `revenue_by_payment_method` reflete apenas transações do dia corrente, conforme a query SQL fornecida.
- Registros com `deleted_at IS NOT NULL` são excluídos de todas as contagens e cálculos.
- As dependências listadas (Funções #1–5, #9–13, #14–19) representam outros módulos de dados que devem existir no banco antes da implementação deste endpoint.
