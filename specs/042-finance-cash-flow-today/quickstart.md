# Quickstart: Fluxo de Caixa do Dia (042)

## Pré-requisitos

- Sessão autenticada com usuário `admin` ou `receptionist`
- Migrations aplicadas até:
  - `037_create_cashier_day_sources.sql`
  - `041_create_get_cash_flow_today_fn.sql`

## Cenário 1 — Sem movimentação no dia

1. Garantir ausência de comandas pagas e de vales pagos no dia.
2. Chamar:
   - `GET /api/finance/cash-flow/today`
3. Esperado:
   - `200 OK`
   - `entradas.* = 0`
   - `saidas.vales_pagos = 0`, `saidas.despesas = 0`, `saidas.total = 0`
   - `lucro_liquido = 0`
   - `por_forma_pagamento.*` com zeros

## Cenário 2 — Entradas por método

1. Inserir comandas pagas no dia:
   - `payment_method='Dinheiro'`
   - `payment_method='PIX'`
   - `payment_method='Cartão'`
2. Chamar `GET /api/finance/cash-flow/today`.
3. Esperado:
   - `entradas.dinheiro`, `entradas.pix`, `entradas.cartao` com somas corretas
   - `entradas.total` igual à soma das três formas
   - `por_forma_pagamento.*.entrada` refletindo as entradas por método

## Cenário 3 — Saídas de vales

1. Inserir `employee_advances` com:
   - `status='approved'`
   - `paid_at` no dia
2. Chamar endpoint.
3. Esperado:
   - `saidas.vales_pagos` com soma correta
   - `saidas.despesas = 0`
   - `saidas.total = saidas.vales_pagos`
   - `lucro_liquido = entradas.total - saidas.total`

## Cenário 4 — Regras de `por_forma_pagamento`

1. Com entradas e saídas no dia, chamar endpoint.
2. Esperado:
   - `por_forma_pagamento.dinheiro.saida = 0`
   - `por_forma_pagamento.pix.saida = 0`
   - `por_forma_pagamento.cartao.saida = 0`
   - `saldo = entrada - saida` para cada forma

## Cenário 5 — Segurança

1. Chamar endpoint sem sessão.
2. Esperado: `401 unauthorized`.
3. Chamar endpoint com usuário `professional`.
4. Esperado: `403 forbidden`.

## Cenário 6 — Data e timestamp

1. Chamar endpoint.
2. Esperado:
   - `date` no formato `YYYY-MM-DD` baseado em `CURRENT_DATE`.
   - `timestamp` em ISO UTC (sufixo `Z`).
