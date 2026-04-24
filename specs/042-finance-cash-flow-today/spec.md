# Feature Specification: Fluxo de Caixa do Dia

**Feature Branch**: `042-finance-cash-flow-today`  
**Created**: 2026-04-24  
**Status**: Draft  
**Input**: User description: "Função #40: Fluxo de Caixa do Dia — GET /api/finance/cash-flow/today"

## Clarifications

### Session 2026-04-24

- Q: Como preencher `por_forma_pagamento.*.saida` quando não há rastreio de saída por método? → A: Nesta versão, `saida=0` para `dinheiro`, `pix` e `cartao`; `saidas.total` concentra a saída real do dia.
- Q: Quais papéis têm acesso ao endpoint no sistema atual? → A: `cashier` mapeia para `receptionist`; papéis permitidos: `admin` e `receptionist`.
- Q: Qual referência oficial para “hoje” no cálculo diário? → A: `CURRENT_DATE` do banco, conforme SQL da função.
- Q: Como tratar `saidas.despesas` sem fonte adicional no escopo atual? → A: Nesta versão, `saidas.despesas=0` e `saidas.total=saidas.vales_pagos`.
- Q: Como definir `date` e `timestamp` no payload? → A: `date = CURRENT_DATE` do banco (`YYYY-MM-DD`) e `timestamp = instante do cálculo em UTC`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Admin visualiza fluxo diário consolidado (Priority: P1)

O usuário autorizado consulta o endpoint e recebe o fluxo do dia com entradas, saídas, lucro líquido e timestamp de cálculo.

**Why this priority**: É a entrega principal da função #40 e base para controle financeiro diário.

**Independent Test**: Chamar `GET /api/finance/cash-flow/today` com usuário autorizado e validar estrutura completa do response 200.

**Acceptance Scenarios**:

1. **Given** usuário autenticado com papel permitido, **When** consulta o endpoint, **Then** recebe `date`, `entradas`, `saidas`, `lucro_liquido`, `por_forma_pagamento` e `timestamp`.
2. **Given** existem comandas pagas no dia, **When** consulta o endpoint, **Then** `entradas.total` é a soma de `dinheiro`, `pix` e `cartao`.
3. **Given** existem saídas no dia, **When** consulta o endpoint, **Then** `lucro_liquido = entradas.total - saidas.total`.

---

### User Story 2 — Admin analisa saldo por forma de pagamento (Priority: P1)

O endpoint retorna detalhamento por forma de pagamento (`dinheiro`, `pix`, `cartao`) com entrada, saída e saldo da forma.

**Why this priority**: Permite identificar rapidamente onde está o resultado líquido do dia por canal de recebimento.

**Independent Test**: Validar `por_forma_pagamento` para cada método e conferir consistência de `saldo = entrada - saida`.

**Acceptance Scenarios**:

1. **Given** há entradas por múltiplos métodos, **When** consulta o endpoint, **Then** cada método retorna `entrada`, `saida` e `saldo`.
2. **Given** não há entradas de um método específico, **When** consulta o endpoint, **Then** esse método retorna zeros sem quebrar o contrato.
3. **Given** há saídas no dia, **When** consulta o endpoint, **Then** `por_forma_pagamento.*.saida` permanece `0` e `saidas.total` representa o total de saídas do dia.

---

### User Story 3 — Sistema valida acesso e isolamento de tenant (Priority: P1)

Somente usuários autorizados podem consultar o fluxo, e os dados devem refletir exclusivamente o salão do usuário autenticado.

**Why this priority**: O endpoint expõe dados financeiros sensíveis e precisa obedecer segurança e isolamento multi-tenant.

**Independent Test**: Executar chamadas sem JWT, com papel não autorizado e com dados de salões distintos.

**Acceptance Scenarios**:

1. **Given** requisição sem autenticação, **When** chama o endpoint, **Then** retorna 401.
2. **Given** usuário autenticado sem papel permitido, **When** chama o endpoint, **Then** retorna 403.
3. **Given** usuário de um salão específico, **When** chama o endpoint, **Then** os agregados consideram apenas registros desse `salon_id`.

---

### Edge Cases

- Não há entradas e não há saídas no dia: retornar 200 com todos os valores zerados.
- Há saídas sem entradas no dia: `lucro_liquido` pode ficar negativo.
- Método de pagamento sem movimentação no dia deve aparecer em `por_forma_pagamento` com zeros.
- Registros soft-deletados (`deleted_at IS NOT NULL`) em `cashier_tickets` não devem entrar no cálculo.
- `from/to` não se aplica a esta rota; ela sempre calcula “hoje”.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE expor `GET /api/finance/cash-flow/today`.
- **FR-002**: O endpoint DEVE exigir autenticação JWT válida.
- **FR-003**: Apenas usuários com papel `admin` ou `receptionist` PODEM acessar o endpoint.
- **FR-004**: O endpoint DEVE calcular entradas por forma de pagamento (`Dinheiro`, `PIX`, `Cartão`) usando apenas comandas pagas no dia e não deletadas.
- **FR-004a**: O filtro de dia para entradas DEVE usar `DATE(close_time) = CURRENT_DATE`.
- **FR-005**: O endpoint DEVE retornar `entradas` com `dinheiro`, `pix`, `cartao` e `total`.
- **FR-006**: O endpoint DEVE calcular saídas de vales pagos no dia (`employee_advances.status='approved'` e `DATE(paid_at)=CURRENT_DATE`) e retornar em `saidas.vales_pagos`.
- **FR-007**: Nesta versão, o endpoint DEVE retornar `saidas.despesas=0` e `saidas.total=saidas.vales_pagos`.
- **FR-008**: O endpoint DEVE calcular `lucro_liquido = entradas.total - saidas.total`.
- **FR-009**: O endpoint DEVE retornar `por_forma_pagamento` com chaves `dinheiro`, `pix`, `cartao`, contendo `entrada`, `saida` e `saldo`.
- **FR-010**: Nesta versão, o endpoint DEVE retornar `saida=0` para todas as formas em `por_forma_pagamento`.
- **FR-011**: Para cada forma de pagamento, o sistema DEVE garantir `saldo = entrada - saida`.
- **FR-012**: O endpoint DEVE retornar `date` em formato `YYYY-MM-DD`, derivado de `CURRENT_DATE` do banco.
- **FR-013**: O endpoint DEVE retornar `timestamp` em ISO 8601 UTC com o instante do cálculo.
- **FR-014**: O endpoint DEVE aplicar isolamento por `salon_id` em todas as queries de agregação.
- **FR-015**: Requisições sem autenticação DEVEM retornar 401.
- **FR-016**: Requisições autenticadas sem permissão DEVEM retornar 403.
- **FR-017**: O endpoint DEVE retornar 200 com estrutura estável mesmo quando não houver movimentação.

### Key Entities *(include if feature involves data)*

- **Comanda de Caixa (`cashier_ticket`)**: fonte das entradas do dia por método de pagamento.
- **Adiantamento de Funcionário (`employee_advance`)**: fonte das saídas do dia (`vales_pagos`).
- **Fluxo Diário de Caixa (`cash_flow_today`)**: projeção de leitura consolidada com entradas, saídas, lucro líquido e distribuição por forma.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das chamadas válidas retornam 200 com o contrato completo da função.
- **SC-002**: Em 100% dos casos, `entradas.total = entradas.dinheiro + entradas.pix + entradas.cartao`.
- **SC-003**: Em 100% dos casos, `lucro_liquido = entradas.total - saidas.total`.
- **SC-004**: Em 100% dos casos, `por_forma_pagamento.*.saida = 0` nesta versão.
- **SC-005**: Em 100% dos casos, para cada forma em `por_forma_pagamento`, `saldo = entrada - saida`.
- **SC-006**: Em 100% dos casos, `saidas.despesas=0` e `saidas.total=saidas.vales_pagos`.
- **SC-007**: Em 100% dos casos, `date` corresponde ao `CURRENT_DATE` do banco.
- **SC-008**: 100% das chamadas sem autenticação retornam 401 e sem permissão retornam 403.

## Assumptions

- O papel `cashier` do enunciado mapeia para o papel operacional `receptionist` já utilizado no sistema.
- A data “hoje” segue `CURRENT_DATE` do banco, conforme SQL fornecido na função.
- Nesta versão, `saidas.despesas` é sempre `0`.
- Nesta versão, `por_forma_pagamento.*.saida` é sempre `0`; saídas reais ficam somente em `saidas`.
- `timestamp` representa o momento do cálculo da resposta em UTC.
