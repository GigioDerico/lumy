# Quickstart: Calcular Comissão de Funcionário

## Pré-requisitos

- Migrations aplicadas até `039_create_get_employee_commission_summary_fn.sql`
- Usuário autenticado com role `admin` ou `receptionist`
- Funcionário existente com `public_id` conhecido

## Cenário 1 — Histórico completo sem filtros

1. Chamar:
   - `GET /api/finance/commissions/3`
2. Esperado:
   - `200 OK`
   - `employee_id = 3`
   - `period` preenchido com intervalo efetivo usado
   - `total_commission`, `services_count`, `breakdown_by_service` coerentes

## Cenário 2 — Filtro explícito por intervalo

1. Chamar:
   - `GET /api/finance/commissions/3?from=2026-04-01&to=2026-04-30`
2. Esperado:
   - `200 OK`
   - `period.from = 2026-04-01`
   - `period.to = 2026-04-30`
   - cálculos restritos ao intervalo

## Cenário 3 — Filtro por período relativo

1. Chamar:
   - `GET /api/finance/commissions/3?period=month`
2. Esperado:
   - `200 OK`
   - período corresponde ao mês corrente (timezone SP)
   - cálculo restrito ao período derivado

## Cenário 4 — Breakdown por serviço

1. Garantir funcionário com serviços diferentes no período.
2. Chamar endpoint com período cobrindo os registros.
3. Esperado:
   - `breakdown_by_service` com 1 item por serviço
   - `commission_earned` calculado por serviço
   - soma de `commission_earned` = `total_commission`

## Cenário 5 — Vales aprovados e pendentes

1. Inserir `employee_advances` do funcionário:
   - `approved` no período
   - `pending` no período
2. Chamar endpoint.
3. Esperado:
   - `advances_approved` soma apenas `approved`
   - `advances_pending` soma apenas `pending`
   - `net_amount_due = total_commission - advances_approved`

## Cenário 6 — Segurança

1. Chamar endpoint sem autenticação.
2. Esperado: `401 unauthorized`.
3. Chamar com usuário `professional`.
4. Esperado: `403 forbidden`.
5. Chamar com `employee_id` inexistente/no outro salão.
6. Esperado: `404 employee_not_found`.

## Cenário 7 — Validação de parâmetros

1. `GET /api/finance/commissions/abc`
   - Esperado: `400 validation_error`
2. `GET /api/finance/commissions/3?from=2026-04-10`
   - Esperado: `400 validation_error` (`from` e `to` juntos)
3. `GET /api/finance/commissions/3?period=year`
   - Esperado: `400 validation_error`
4. `GET /api/finance/commissions/3?from=2026-05-10&to=2026-05-01`
   - Esperado: `400 validation_error`
