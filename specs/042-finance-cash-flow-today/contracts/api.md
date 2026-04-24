# API Contract: GET /api/finance/cash-flow/today

## Request

**Method**: `GET`  
**Path**: `/api/finance/cash-flow/today`  
**Auth**: sessão JWT (cookie) com role autorizada (`admin`/`receptionist`)  
**Content-Type**: `application/json`

Sem body e sem query params.

---

## Response

### 200 OK

```json
{
  "date": "2026-04-19",
  "entradas": {
    "dinheiro": 3280.0,
    "pix": 5447.0,
    "cartao": 7181.0,
    "total": 15908.0
  },
  "saidas": {
    "vales_pagos": 500.0,
    "despesas": 0.0,
    "total": 500.0
  },
  "lucro_liquido": 15408.0,
  "por_forma_pagamento": {
    "dinheiro": {
      "entrada": 3280.0,
      "saida": 0.0,
      "saldo": 3280.0
    },
    "pix": {
      "entrada": 5447.0,
      "saida": 0.0,
      "saldo": 5447.0
    },
    "cartao": {
      "entrada": 7181.0,
      "saida": 0.0,
      "saldo": 7181.0
    }
  },
  "timestamp": "2026-04-19T18:00:00.000Z"
}
```

Regras contratuais da versão:
1. `date` vem de `CURRENT_DATE` do banco (`YYYY-MM-DD`).
2. `timestamp` é o instante do cálculo em UTC (`ISO 8601`).
3. `saidas.despesas=0`.
4. `por_forma_pagamento.*.saida=0`.

---

## Error Responses

### 401 Unauthorized
Sem sessão autenticada válida.

```json
{ "error": "unauthorized" }
```

### 403 Forbidden
Usuário autenticado sem role permitida.

```json
{ "error": "forbidden" }
```

### 500 Internal Server Error
Falha não mapeada (RPC/DB/serialização).

```json
{ "error": "internal_error" }
```

---

## Behavioral Notes

1. Todos os valores monetários devem ser retornados em **reais**.
2. O cálculo diário é restrito ao `salon_id` do usuário autenticado.
3. `lucro_liquido = entradas.total - saidas.total`.
4. Em ausência de movimentação do dia, o endpoint responde 200 com todos os valores zerados e estrutura completa.
