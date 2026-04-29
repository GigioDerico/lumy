# API Contract: GET /api/commands/open

## Endpoint

```
GET /api/commands/open
Authorization: Bearer <session-token>
```

---

## Respostas

### 200 OK — Lista de comandas abertas

```json
{
  "count": 2,
  "open_commands": [
    {
      "id": "uuid-comanda-1",
      "customer": {
        "id": "uuid-customer-1",
        "name": "Heloisa Silva",
        "phone": "(11) 99999-8888"
      },
      "open_time": "2026-04-23T10:30:00.000Z",
      "total_amount": 540.00,
      "items_count": 3
    },
    {
      "id": "uuid-comanda-2",
      "customer": null,
      "open_time": "2026-04-23T09:00:00.000Z",
      "total_amount": 80.00,
      "items_count": 1
    }
  ]
}
```

### 200 OK — Sem comandas abertas

```json
{
  "count": 0,
  "open_commands": []
}
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden — Papel sem permissão

```json
{ "error": "forbidden" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

---

## Campos da Resposta

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `count` | integer | Total de comandas abertas |
| `open_commands[].id` | string (uuid) | Identificador da comanda |
| `open_commands[].customer` | object \| null | Dados do cliente; `null` para comandas avulsas |
| `open_commands[].customer.id` | string (uuid) | Identificador do cliente |
| `open_commands[].customer.name` | string | Nome do cliente |
| `open_commands[].customer.phone` | string \| null | Telefone do cliente |
| `open_commands[].open_time` | string (ISO 8601) | Horário de abertura da comanda |
| `open_commands[].total_amount` | number | Valor acumulado em reais |
| `open_commands[].items_count` | integer | Quantidade de itens não excluídos |

---

## Exemplos de Requisição

### Admin lista comandas abertas
```
GET /api/commands/open  (autenticado como admin)
→ 200 com todas as comandas abertas do salão, ordenadas por open_time DESC
```

### Usuário sem permissão
```
GET /api/commands/open  (autenticado como professional)
→ 403 forbidden
```

### Sem autenticação
```
GET /api/commands/open
→ 401 unauthorized
```
