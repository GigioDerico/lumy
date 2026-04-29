# Data Model: Fluxo de Caixa do Dia (042)

## Entidade de Resposta (projeção)

### `cash_flow_today_response` (derivada)

Representa o payload completo de `GET /api/finance/cash-flow/today`.

**Campos principais**:
- `date` (string `YYYY-MM-DD`): data de referência (`CURRENT_DATE`).
- `entradas`:
  - `dinheiro` (number em reais)
  - `pix` (number em reais)
  - `cartao` (number em reais)
  - `total` (number em reais)
- `saidas`:
  - `vales_pagos` (number em reais)
  - `despesas` (number em reais, nesta versão sempre `0`)
  - `total` (number em reais)
- `lucro_liquido` (number em reais)
- `por_forma_pagamento`:
  - `dinheiro`: `entrada`, `saida`, `saldo`
  - `pix`: `entrada`, `saida`, `saldo`
  - `cartao`: `entrada`, `saida`, `saldo`
- `timestamp` (string ISO 8601 UTC): momento do cálculo.

**Invariantes**:
- `entradas.total = entradas.dinheiro + entradas.pix + entradas.cartao`
- `saidas.total = saidas.vales_pagos + saidas.despesas`
- `lucro_liquido = entradas.total - saidas.total`
- Nesta versão: `por_forma_pagamento.*.saida = 0`
- `por_forma_pagamento.*.saldo = por_forma_pagamento.*.entrada - por_forma_pagamento.*.saida`

---

## Entidades de Domínio Reutilizadas

### `cashier_tickets`
- Fonte das entradas do dia.
- Campos relevantes: `salon_id`, `is_paid`, `close_time`, `payment_method`, `total_amount`, `deleted_at`.

### `employee_advances`
- Fonte de saídas por vales pagos.
- Campos relevantes: `salon_id`, `status`, `amount`, `paid_at`.

### `profiles`
- Fonte de autorização e contexto de tenant.
- Campos relevantes: `user_id`, `role`, `salon_id`.

---

## Função SQL Nova

### `public.get_cash_flow_today`

**Assinatura proposta**:
```sql
get_cash_flow_today(
  p_salon_id uuid
) returns jsonb
```

**Comportamento esperado**:
1. Definir data de referência com `CURRENT_DATE`.
2. Agregar entradas por `payment_method` (`Dinheiro`, `PIX`, `Cartão`) em comandas pagas e não deletadas.
3. Calcular `entradas.total`.
4. Agregar `vales_pagos` de `employee_advances` aprovados e pagos no dia.
5. Definir `despesas=0` nesta versão; calcular `saidas.total`.
6. Calcular `lucro_liquido`.
7. Montar `por_forma_pagamento` com `saida=0` e `saldo=entrada`.
8. Retornar envelope `status='ok'` + payload.

---

## Regras de Validação por Camada

### API
- Sem query params e sem body.
- Apenas autenticação/role/contexto de salão.

### Banco
- Entradas: `is_paid = true`, `DATE(close_time) = CURRENT_DATE`, `deleted_at IS NULL`.
- Saídas: `status='approved'`, `DATE(paid_at)=CURRENT_DATE`.
- Filtro obrigatório por `salon_id`.

---

## Conversão Monetária

- Persistência e agregação no banco: centavos (`integer`).
- Retorno HTTP: reais (`number`) com conversão na borda da API.
