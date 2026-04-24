# API Contract: GET /api/finance/commissions-summary

## Request

**Method**: `GET`  
**Path**: `/api/finance/commissions-summary`  
**Auth**: sessão JWT (cookie) com role `admin`.  
**Content-Type**: `application/json`

### Query Params

```ts
const CommissionsSummaryQuerySchema = z
  .object({
    period: z.enum(["day", "week", "month", "all"]).optional(),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .refine((value) => Boolean(value.from) === Boolean(value.to), {
    message: "from e to devem ser informados juntos",
  });
```

Regras:
1. `from/to` prevalece sobre `period`.
2. Sem filtros, o comportamento equivale a `period=all`.
3. `week` = semana calendário atual (segunda-domingo) em `America/Sao_Paulo`.

---

## Response

### 200 OK

```json
{
  "period": "month",
  "from": "2026-04-01",
  "to": "2026-04-30",
  "commissions": [
    {
      "employee_id": 3,
      "employee_name": "Michelle Ferreira",
      "total_commission": 2145.5,
      "services_count": 18,
      "advances": 500.0,
      "net_due": 1645.5,
      "paid": false
    },
    {
      "employee_id": 5,
      "employee_name": "Vilma Ferreira",
      "total_commission": 1890.0,
      "services_count": 15,
      "advances": 300.0,
      "net_due": 1590.0,
      "paid": false
    }
  ],
  "total_commissions": 4035.5,
  "total_paid": 0.0,
  "total_pending": 4035.5
}
```

Observações contratuais:
1. A lista `commissions` inclui todos os funcionários ativos do salão, inclusive com comissão zero.
2. Nesta versão: `paid=false` para todos os itens; `total_paid=0`; `total_pending=total_commissions`.
3. Valores monetários são retornados em reais.

---

## Error Responses

### 400 Bad Request
Parâmetros inválidos (ex.: `from` sem `to`, data inválida, `period` inválido).

```json
{ "error": "validation_error", "details": "..." }
```

### 401 Unauthorized
Sem autenticação válida.

```json
{ "error": "unauthorized" }
```

### 403 Forbidden
Usuário autenticado sem permissão (`admin` requerido).

```json
{ "error": "forbidden" }
```

### 500 Internal Server Error
Falha não mapeada.

```json
{ "error": "internal_error" }
```
