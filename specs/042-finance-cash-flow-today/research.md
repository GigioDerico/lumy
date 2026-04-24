# Research: Fluxo de Caixa do Dia (042)

## Decisão 1: Endpoint e autorização

**Decision**: expor `GET /api/finance/cash-flow/today` com autorização para `admin` e `receptionist` (mapeamento do papel operacional de caixa).

**Rationale**:
- Clarificação fechada na spec.
- O sistema atual usa `receptionist` no lugar de `cashier`.
- Mantém consistência com endpoints financeiros/caixa já implementados.

**Alternatives considered**:
- Exigir papel literal `cashier`: rejeitado (papel não presente no domínio atual).
- Permitir só `admin`: rejeitado por restringir operação de caixa.

---

## Decisão 2: Referência temporal de “hoje”

**Decision**: usar `CURRENT_DATE` do banco para o recorte diário, conforme SQL de referência da função.

**Rationale**:
- A especificação e clarificação definiram explicitamente essa referência.
- Mantém alinhamento com consultas SQL fornecidas.

**Alternatives considered**:
- Forçar timezone `America/Sao_Paulo`: rejeitado para esta versão (seria desvio do contrato clarificado).
- Timezone configurável por salão: rejeitado por expansão de escopo.

---

## Decisão 3: Regra de saídas nesta versão

**Decision**:
- `saidas.vales_pagos` vem de `employee_advances` aprovados e pagos no dia.
- `saidas.despesas = 0`.
- `saidas.total = saidas.vales_pagos`.

**Rationale**:
- Não há fonte adicional de despesas definida no escopo atual.
- Evita números artificiais sem rastreabilidade.

**Alternatives considered**:
- Somar despesas de fonte não especificada: rejeitado.
- Remover `despesas` do contrato: rejeitado por quebra de resposta esperada.

---

## Decisão 4: `por_forma_pagamento` sem rateio artificial

**Decision**: nesta versão, `por_forma_pagamento.*.saida = 0` para `dinheiro`, `pix` e `cartao`; portanto `saldo = entrada`.

**Rationale**:
- Não existe rastreio de saída por método de pagamento.
- Clarificação definiu explicitamente não ratear.

**Alternatives considered**:
- Rateio proporcional por entrada: rejeitado por não representar movimento real.
- Debitar tudo em `dinheiro`: rejeitado por distorcer o saldo por método.

---

## Decisão 5: `date` e `timestamp` no payload

**Decision**:
- `date` = `CURRENT_DATE` do banco em `YYYY-MM-DD`.
- `timestamp` = instante do cálculo em UTC (`ISO 8601`).

**Rationale**:
- Contrato clarificado e verificável de forma determinística.
- Preserva auditabilidade do momento de geração da resposta.

**Alternatives considered**:
- Definir ambos em timezone local: rejeitado nesta versão.
- Derivar `timestamp` de último evento do dia: rejeitado por complexidade sem ganho no escopo.

---

## Decisão 6: Estratégia de implementação

**Decision**: criar RPC SQL dedicada (ex.: `get_cash_flow_today`) e consumir via Route Handler com validação e mapeamento de erro.

**Rationale**:
- Centraliza regra financeira em um único ponto.
- Reaproveita padrão validado em features #39 e #41.

**Alternatives considered**:
- Agregar tudo no TypeScript com múltiplas queries: rejeitado por maior risco de inconsistência.
