# API Contract: GET /api/customers/:id

**Branch**: `010-get-customer-detail` | **Date**: 2026-04-21

## Endpoint

```
GET /api/customers/:id
```

## Authentication

- Header: `Cookie: sb-<project>-auth-token=<JWT>` (Supabase session)
- Roles permitidos: `admin`, `receptionist`

## Path Parameters

| Param | Type   | Validação           |
|-------|--------|---------------------|
| `id`  | string | UUID v4 obrigatório |

## Responses

### 200 OK — Perfil completo do cliente

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Heloisa Silva",
  "email": "heloisa@email.com",
  "phone": "(11) 99999-8888",
  "preferences": {
    "favorite_services": [1, 5, 12],
    "notes": "Alergia a ácido acrílico"
  },
  "total_appointments": 15,
  "total_spent": 2250.00,
  "last_appointment": "2026-04-18T14:00:00Z",
  "service_history": [
    {
      "id": "abc12345-...",
      "service_name": "Manicure Gel",
      "employee_name": "Michelle Ferreira",
      "date": "2026-04-18T14:00:00Z",
      "price": 150.00,
      "status": "Finalizado"
    }
  ],
  "created_at": "2025-01-10T10:00:00Z"
}
```

| Campo               | Tipo                    | Notas                                    |
|---------------------|-------------------------|------------------------------------------|
| `id`                | string (uuid)           |                                          |
| `name`              | string                  |                                          |
| `email`             | string \| null          |                                          |
| `phone`             | string \| null          |                                          |
| `preferences`       | object \| null          | `{ favorite_services?, notes? }`         |
| `total_appointments`| number                  | Todos os agendamentos não-deletados      |
| `total_spent`       | number (float, reais)   | Soma de tickets pagos e não-deletados    |
| `last_appointment`  | string (ISO 8601) \| null | Último agendamento "Finalizado"         |
| `service_history`   | array (≤50 itens)       | Apenas status "Finalizado", mais recentes|
| `created_at`        | string (ISO 8601)       |                                          |

#### `service_history[]`

| Campo           | Tipo                  | Notas                                        |
|-----------------|-----------------------|----------------------------------------------|
| `id`            | string (uuid)         | ID do agendamento                            |
| `service_name`  | string \| null        | Null se serviço foi removido                 |
| `employee_name` | string \| null        | Null se funcionário foi removido             |
| `date`          | string (ISO 8601)     | `start_time` do agendamento                  |
| `price`         | number (float, reais) | Valor cobrado no caixa; fallback: preço do serviço |
| `status`        | `"Finalizado"`        |                                              |

### 400 Bad Request — ID inválido

```json
{ "error": "validation_error" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 404 Not Found

```json
{ "error": "not_found" }
```

Disparado quando: cliente não existe, pertence a outro salão, ou está soft-deleted.

## Behavior Notes

- `service_history` é limitado a 50 entradas mais recentes com status "Finalizado"
- `total_appointments` inclui todos os status (não apenas Finalizados)
- `total_spent` e `price` são retornados em reais (float); centavos são divididos por 100 no handler
- Cliente de outro salão retorna 404 (não expõe a existência)
