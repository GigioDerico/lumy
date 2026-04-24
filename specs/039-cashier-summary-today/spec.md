# Feature Specification: Histórico de Caixa do Dia

**Feature Branch**: `039-cashier-summary-today`  
**Created**: 2026-04-24  
**Status**: Draft  
**Input**: User description: "Função #37: Histórico de Caixa do Dia — GET /api/cashier/summary-today"

## Clarifications

### Session 2026-04-24

- Q: O papel `cashier` do enunciado corresponde a qual papel interno do Lumy? → A: `cashier` mapeia para `receptionist`; papéis autorizados: `admin` e `receptionist`.
- Q: Qual regra oficial para `actual_total` e `difference` nesta função? → A: `expected_total = summary.total`; `actual_total = expected_total - expenses.total_expenses`; `difference = actual_total - expected_total`.
- Q: A data "hoje" deve considerar qual referência temporal? → A: `CURRENT_DATE` do banco (conforme SQL fornecido), até existir requisito explícito de timezone por salão.
- Q: O que define o campo `closed`? → A: `closed=true` quando o fechamento diário de caixa (Função #31) foi concluído para a data; caso contrário `false`.
- Q: Quando não houver abertura de caixa no dia, qual formato do retorno? → A: Responder 200 com `cash_open: null`, mantendo os demais campos do contrato.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Operador consulta o consolidado financeiro do dia (Priority: P1)

Um usuário autorizado do caixa acessa o endpoint e recebe uma visão única do dia atual com abertura de caixa, total por forma de pagamento, despesas e diferença de fechamento.

**Why this priority**: É a visão operacional central para acompanhamento de caixa em tempo real e conferência de encerramento.

**Independent Test**: Com dados de comandas pagas no dia e abertura de caixa registrada, chamar `GET /api/cashier/summary-today` e validar estrutura, totais e status HTTP 200.

**Acceptance Scenarios**:

1. **Given** usuário autenticado com papel `admin` ou `receptionist`, **When** solicita `GET /api/cashier/summary-today`, **Then** recebe 200 com `date`, `cash_open`, `summary`, `expenses`, `expected_total`, `actual_total`, `difference` e `closed`.
2. **Given** pagamentos do dia em múltiplos métodos, **When** consulta o resumo, **Then** `summary.dinheiro`, `summary.pix`, `summary.cartao`, `summary.total` e `summary.transactions_count` refletem os agregados do dia corrente.
3. **Given** não há transações no dia, **When** consulta o resumo, **Then** o endpoint retorna 200 com totais zerados e estrutura completa.

---

### User Story 2 — Operador valida impacto das despesas no caixa do dia (Priority: P1)

O endpoint retorna despesas do dia (vales e outras despesas) e o efeito líquido sobre o caixa, permitindo conferência do valor esperado versus o valor efetivo.

**Why this priority**: Sem dedução de despesas, o resumo diário não representa a realidade do caixa e compromete a conciliação.

**Independent Test**: Com `employee_advances` pagos no dia, consultar o endpoint e validar `expenses.vales_paid`, `expenses.total_expenses`, `actual_total` e `difference`.

**Acceptance Scenarios**:

1. **Given** existe valor de vales pagos no dia, **When** consulta o resumo, **Then** `expenses.vales_paid` reflete a soma de `employee_advances.amount` com `status='approved'` e `DATE(paid_at)=CURRENT_DATE`.
2. **Given** `other_expenses` do dia é zero, **When** consulta o resumo, **Then** `expenses.total_expenses` é igual a `expenses.vales_paid`.
3. **Given** há despesas no dia, **When** consulta o resumo, **Then** `actual_total = expected_total - expenses.total_expenses` e `difference = actual_total - expected_total`.

---

### User Story 3 — Sistema protege acesso e isolamento multi-tenant (Priority: P1)

Somente usuários autorizados conseguem consultar o resumo, e os dados retornados são restritos ao salão do usuário autenticado.

**Why this priority**: O endpoint expõe dados financeiros sensíveis, exigindo autorização e isolamento por salão.

**Independent Test**: Executar chamadas sem autenticação, com papel não autorizado e com usuários de salões distintos, validando respostas de erro e ausência de vazamento.

**Acceptance Scenarios**:

1. **Given** requisição sem autenticação válida, **When** chama o endpoint, **Then** retorna 401.
2. **Given** usuário autenticado sem papel permitido, **When** chama o endpoint, **Then** retorna 403.
3. **Given** usuário autenticado de um salão, **When** chama o endpoint, **Then** os agregados consideram somente dados daquele `salon_id`.

---

### Edge Cases

- Não existe abertura de caixa no dia: o endpoint deve responder 200 com `cash_open: null` e agregados financeiros calculados normalmente.
- Existem pagamentos com método fora do trio esperado: devem ser ignorados dos campos nomeados (`dinheiro`, `pix`, `cartao`) e ainda compor `summary.total`/`transactions_count` apenas se estiverem dentro do domínio permitido da aplicação.
- Não há despesas (`employee_advances`) no dia: `vales_paid`, `other_expenses` e `total_expenses` retornam `0`.
- Há comandas pagas soft-deletadas: não entram nos agregados (`deleted_at IS NULL` obrigatório).
- Caixa já fechado no dia (dependência da Função #31): `closed` deve retornar `true`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE expor `GET /api/cashier/summary-today`.
- **FR-002**: O endpoint DEVE exigir autenticação JWT válida.
- **FR-003**: Apenas usuários com papel `admin` ou `receptionist` PODEM acessar o endpoint.
- **FR-004**: Requisições sem autenticação DEVEM retornar 401.
- **FR-005**: Requisições autenticadas sem permissão DEVEM retornar 403.
- **FR-006**: O resumo DEVE ser calculado para a data corrente (`CURRENT_DATE`) do contexto de execução.
- **FR-007**: O sistema DEVE agregar comandas pagas (`is_paid = true`) do dia e não deletadas (`deleted_at IS NULL`) por método de pagamento.
- **FR-008**: A resposta DEVE conter `summary` com `dinheiro`, `pix`, `cartao`, `total` e `transactions_count`.
- **FR-009**: O sistema DEVE calcular `expenses.vales_paid` somando `employee_advances.amount` com `status='approved'` pagos no dia.
- **FR-010**: O sistema DEVE retornar `expenses.other_expenses` e `expenses.total_expenses`, onde `total_expenses = vales_paid + other_expenses`.
- **FR-011**: O sistema DEVE retornar `expected_total` como o total bruto de recebimentos do dia (`summary.total`).
- **FR-012**: O sistema DEVE retornar `actual_total = expected_total - expenses.total_expenses`.
- **FR-013**: O sistema DEVE retornar `difference = actual_total - expected_total`.
- **FR-014**: O sistema DEVE retornar `cash_open` com `amount`, `opened_by` e `opened_at` da abertura do dia; se inexistente, retornar `cash_open: null`.
- **FR-015**: O sistema DEVE retornar `closed` indicando se o caixa do dia já foi encerrado (dependência da Função #31).
- **FR-016**: A resposta de sucesso DEVE seguir o contrato JSON definido para status 200, preservando nomes e estrutura de campos.
- **FR-017**: O endpoint DEVE aplicar isolamento por salão em todas as consultas agregadas.

### Key Entities *(include if feature involves data)*

- **Abertura de Caixa do Dia (`cash_open`)**: Registro da abertura diária contendo valor inicial, usuário responsável e horário de abertura.
- **Comanda de Caixa (`cashier_ticket`)**: Fonte dos recebimentos pagos no dia, com total e método de pagamento.
- **Adiantamento/Vale (`employee_advances`)**: Fonte de despesas do dia para compor `vales_paid`.
- **Resumo Diário de Caixa (`cashier_daily_summary`)**: Projeção de leitura (não necessariamente persistida) contendo consolidado financeiro de entrada, despesas e diferença.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das chamadas autorizadas retornam 200 com payload completo e compatível com o contrato.
- **SC-002**: 100% das chamadas sem autenticação retornam 401 sem exposição de dados.
- **SC-003**: 100% das chamadas sem papel permitido retornam 403.
- **SC-004**: Em 100% dos casos, `summary.total` coincide com a soma dos valores pagos do dia filtrados por `is_paid=true` e `deleted_at IS NULL`.
- **SC-005**: Em 100% dos casos, `actual_total` e `difference` seguem as fórmulas definidas no contrato.

## Assumptions

- A data corrente da feature é baseada no `CURRENT_DATE` do banco/servidor.
- Os métodos de pagamento mapeados na resposta são `Dinheiro`, `PIX` e `Cartão`, convertidos para os campos `dinheiro`, `pix` e `cartao`.
- O campo `other_expenses` permanece `0` nesta versão enquanto não houver fonte adicional além de vales pagos.
- A indicação de caixa fechado (`closed`) reutiliza a lógica e/ou fonte da Função #31.
- As dependências das Funções #1 a #5 já fornecem autenticação, autorização e contexto de salão.
