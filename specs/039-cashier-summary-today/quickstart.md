# Quickstart: Histórico de Caixa do Dia

## Pré-requisitos

- Sessão autenticada com usuário `admin` ou `receptionist`
- Migrations aplicadas até:
  - `037_create_cashier_day_sources.sql`
  - `038_create_get_cashier_summary_today_fn.sql`

## Cenário 1 — Sem abertura e sem movimento

1. Garantir ausência de registros do dia em `cashier_day_sessions`, `cashier_tickets` pagos e `employee_advances`.
2. Chamar:
   - `GET /api/cashier/summary-today`
3. Esperado:
   - `200 OK`
   - `cash_open: null`
   - Todos os totais zerados
   - `closed: false`

## Cenário 2 — Com abertura de caixa

1. Inserir sessão do dia em `cashier_day_sessions`:
   - `open_amount = 10000` (R$ 100,00)
   - `opened_by_email = 'admin@studio.com'`
2. Chamar `GET /api/cashier/summary-today`.
3. Esperado:
   - `cash_open.amount = 100.00`
   - `cash_open.opened_by = 'admin@studio.com'`
   - `cash_open.opened_at` em ISO UTC

## Cenário 3 — Consolidado por método de pagamento

1. Inserir comandas pagas no dia em `cashier_tickets`:
   - 2 com `payment_method='Dinheiro'`
   - 1 com `payment_method='PIX'`
   - 1 com `payment_method='Cartão'`
2. Chamar `GET /api/cashier/summary-today`.
3. Esperado:
   - `summary.dinheiro`, `summary.pix`, `summary.cartao` com somas corretas
   - `summary.total` = soma dos métodos
   - `summary.transactions_count` = número de comandas pagas do dia

## Cenário 4 — Vales pagos impactando total líquido

1. Inserir em `employee_advances` com `status='approved'` e `paid_at` no dia.
2. Chamar `GET /api/cashier/summary-today`.
3. Esperado:
   - `expenses.vales_paid` com soma correta
   - `expenses.other_expenses = 0`
   - `expenses.total_expenses = vales_paid`
   - `actual_total = expected_total - total_expenses`
   - `difference = actual_total - expected_total`

## Cenário 5 — Caixa fechado no dia

1. Atualizar sessão do dia com `closed_at` preenchido.
2. Chamar `GET /api/cashier/summary-today`.
3. Esperado:
   - `closed: true`

## Cenário 6 — Segurança

1. Chamar endpoint sem sessão.
2. Esperado: `401 unauthorized`.
3. Chamar endpoint com usuário `professional`.
4. Esperado: `403 forbidden`.
