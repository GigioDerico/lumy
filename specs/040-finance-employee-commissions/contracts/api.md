# API Contract: GET /api/finance/commissions/:employee_id

## Request

**Method**: `GET`  
**Path**: `/api/finance/commissions/:employee_id`  
**Path params**:
- `employee_id` (número inteiro positivo; corresponde a `employees.public_id`)
  
**Auth**: sessão JWT (cookie) com role permitida (`admin` ou `receptionist`)  
**Content-Type**: `application/json`

## Query Params

- `from` (`YYYY-MM-DD`, opcional)
- `to` (`YYYY-MM-DD`, opcional)
- `period` (`day|week|month`, opcional)

Regras:
1. `from` e `to` devem ser enviados juntos.
2. Se `from/to` existir, `period` é ignorado.
3. Sem filtros, o cálculo usa histórico completo.

---

## Response

### 200 OK

```json
{
  "employee_id": 3,
  "employee_name": "Michelle Ferreira",
  "period": {
    "from": "2026-04-01",
    "to": "2026-04-30"
  },
  "total_commission": 2145.5,
  "services_count": 18,
  "breakdown_by_service": [
    {
      "service_id": 5,
      "service_name": "Manicure Gel",
      "count": 8,
      "total_value": 1200.0,
      "commission_rate": 30,
      "commission_earned": 360.0
    }
  ],
  "advances_approved": 500,
  "advances_pending": 200,
  "net_amount_due": 1645.5,
  "paid": false,
  "calculated_at": "2026-04-19T10:30:00.000Z"
}
```

---

## Error Responses

### 400 Bad Request
Parâmetros inválidos (`employee_id`, `from/to`, `period`).

```json
{
  "error": "validation_error",
  "details": "from e to devem ser informados juntos"
}
```

### 401 Unauthorized
Sem sessão válida.

```json
{ "error": "unauthorized" }
```

### 403 Forbidden
Usuário autenticado sem role permitida.

```json
{ "error": "forbidden" }
```

### 404 Not Found
Funcionário não encontrado no salão do usuário.

```json
{ "error": "employee_not_found" }
```

### 500 Internal Server Error
Falha não mapeada.

```json
{ "error": "internal_error" }
```

---

## Behavioral Notes

1. Valores monetários são retornados em **reais**; no banco são mantidos em centavos.
2. Cálculo considera apenas comandas pagas (`is_paid = true`) e itens ativos (`deleted_at IS NULL`).
3. Recorte temporal usa referência de negócio `America/Sao_Paulo`.
4. `paid` é retornado como `false` nesta versão (campo reservado para evolução de quitação por período).
