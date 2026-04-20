# API Contract: Dashboard Metrics

**Endpoint**: `GET /api/dashboard/metrics`  
**Autenticação**: JWT via cookie de sessão Supabase (obrigatório)  
**Autorização**: `role === 'admin'` no perfil do usuário autenticado

---

## Request

```
GET /api/dashboard/metrics
Cookie: sb-<ref>-auth-token=<jwt>
```

Sem parâmetros de query. Sem body.

---

## Responses

### 200 OK

```json
{
  "total_sales": 141,
  "total_revenue": 159.08,
  "total_services": 3067,
  "total_customers": 141,
  "revenue_by_payment_method": {
    "dinheiro": 32.80,
    "pix": 54.47,
    "cartao": 71.81
  },
  "today_appointments": {
    "total": 12,
    "confirmed": 10,
    "pending": 2,
    "completed": 8
  },
  "top_services": [
    {
      "id": "uuid",
      "name": "Manicure Gel",
      "count": 156,
      "revenue": 2340.00
    }
  ],
  "revenue_this_month": 8500.00,
  "revenue_this_week": 2100.00,
  "revenue_today": 450.00,
  "generated_at": "2026-04-20T13:30:00.000Z"
}
```

**Notas sobre os campos**:

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `total_sales` | `number` (int) | Agendamentos com status `Finalizado` e não deletados, do salão do admin |
| `total_revenue` | `number` (float, reais) | Soma de `total_amount` de `cashier_tickets` pagos e não deletados |
| `total_services` | `number` (int) | Serviços ativos (não deletados) do salão |
| `total_customers` | `number` (int) | Clientes ativos (não deletados) do salão |
| `revenue_by_payment_method` | `object` | Receita por método de pagamento **do dia corrente** (UTC-3) |
| `today_appointments.total` | `number` (int) | Total de agendamentos do dia (UTC-3), não deletados |
| `today_appointments.confirmed` | `number` (int) | Agendamentos com status `Confirmado` no dia |
| `today_appointments.pending` | `number` (int) | Agendamentos com status `Pendente` no dia |
| `today_appointments.completed` | `number` (int) | Agendamentos com status `Finalizado` no dia |
| `top_services` | `array` (max 10) | Top 10 serviços por quantidade de realizações; `revenue` em reais |
| `revenue_this_month` | `number` (float, reais) | Receita do mês corrente (UTC-3) |
| `revenue_this_week` | `number` (float, reais) | Receita da semana corrente (UTC-3, começa domingo) |
| `revenue_today` | `number` (float, reais) | Receita do dia corrente (UTC-3) |
| `generated_at` | `string` (ISO 8601 UTC) | Timestamp de geração da resposta |

---

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

Disparado quando: sem cookie de sessão, sessão expirada, JWT inválido.

---

### 403 Forbidden

```json
{ "error": "forbidden" }
```

Disparado quando: usuário autenticado mas `role !== 'admin'`.

---

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

Disparado quando: qualquer uma das queries paralelas falhar. Nenhum dado parcial é retornado.

---

## Comportamento de timezone

Todos os campos com escopo temporal ("hoje", "esta semana", "este mês") usam **`America/Sao_Paulo`** como referência:

```
"hoje"      = DATE(timezone('America/Sao_Paulo', coluna_utc)) = CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo'
"esta semana" = DATE_TRUNC('week', timezone('America/Sao_Paulo', coluna_utc))
"este mês"  = DATE_TRUNC('month', timezone('America/Sao_Paulo', coluna_utc))
```

---

## Queries SQL (referência de implementação)

```sql
-- total_sales
SELECT COUNT(*) AS total_sales
FROM appointments
WHERE status = 'Finalizado'
  AND salon_id = $1
  AND deleted_at IS NULL;

-- total_revenue (em centavos → dividir por 100 na resposta)
SELECT COALESCE(SUM(total_amount), 0) AS total_revenue_cents
FROM cashier_tickets
WHERE is_paid = true
  AND salon_id = $1
  AND deleted_at IS NULL;

-- total_services
SELECT COUNT(*) AS total_services
FROM services
WHERE salon_id = $1
  AND deleted_at IS NULL;

-- total_customers
SELECT COUNT(*) AS total_customers
FROM customers
WHERE salon_id = $1
  AND deleted_at IS NULL;

-- revenue_by_payment_method (dia corrente, UTC-3)
SELECT payment_method, COALESCE(SUM(total_amount), 0) AS amount_cents
FROM cashier_tickets
WHERE is_paid = true
  AND salon_id = $1
  AND DATE(timezone('America/Sao_Paulo', close_time)) =
      CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo'
  AND deleted_at IS NULL
GROUP BY payment_method;

-- today_appointments (dia corrente, UTC-3)
SELECT
  COUNT(*) FILTER (WHERE true)                     AS total,
  COUNT(*) FILTER (WHERE status = 'Confirmado')    AS confirmed,
  COUNT(*) FILTER (WHERE status = 'Pendente')      AS pending,
  COUNT(*) FILTER (WHERE status = 'Finalizado')    AS completed
FROM appointments
WHERE salon_id = $1
  AND DATE(timezone('America/Sao_Paulo', scheduled_date)) =
      CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo'
  AND deleted_at IS NULL;

-- top_services (top 10 por count)
SELECT
  s.id,
  s.name,
  COUNT(a.id)                                         AS count,
  COALESCE(SUM(ct.total_amount), 0)                   AS revenue_cents
FROM services s
JOIN appointments a
  ON a.service_id = s.id
  AND a.status = 'Finalizado'
  AND a.deleted_at IS NULL
  AND a.salon_id = $1
LEFT JOIN cashier_tickets ct
  ON ct.appointment_id = a.id
  AND ct.is_paid = true
  AND ct.deleted_at IS NULL
WHERE s.salon_id = $1
  AND s.deleted_at IS NULL
GROUP BY s.id, s.name
ORDER BY count DESC
LIMIT 10;

-- revenue_this_month (UTC-3)
SELECT COALESCE(SUM(total_amount), 0) AS amount_cents
FROM cashier_tickets
WHERE is_paid = true
  AND salon_id = $1
  AND DATE_TRUNC('month', timezone('America/Sao_Paulo', close_time)) =
      DATE_TRUNC('month', NOW() AT TIME ZONE 'America/Sao_Paulo')
  AND deleted_at IS NULL;

-- revenue_this_week (UTC-3)
SELECT COALESCE(SUM(total_amount), 0) AS amount_cents
FROM cashier_tickets
WHERE is_paid = true
  AND salon_id = $1
  AND DATE_TRUNC('week', timezone('America/Sao_Paulo', close_time)) =
      DATE_TRUNC('week', NOW() AT TIME ZONE 'America/Sao_Paulo')
  AND deleted_at IS NULL;

-- revenue_today (UTC-3)
SELECT COALESCE(SUM(total_amount), 0) AS amount_cents
FROM cashier_tickets
WHERE is_paid = true
  AND salon_id = $1
  AND DATE(timezone('America/Sao_Paulo', close_time)) =
      CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo'
  AND deleted_at IS NULL;
```
