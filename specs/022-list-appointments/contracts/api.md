# API Contract: GET /api/appointments

**Feature**: 022-list-appointments | **Date**: 2026-04-22

## Endpoint

```
GET /api/appointments
```

## Query Parameters

| Parâmetro   | Tipo    | Obrigatório | Validação                                              |
|-------------|---------|-------------|--------------------------------------------------------|
| page        | integer | Não         | `z.coerce.number().int().min(1).default(1)`            |
| date        | string  | Não         | Formato YYYY-MM-DD — 400 se inválido                   |
| employee_id | string  | Não         | UUID válido — 400 se inválido; ignorado para "professional" |
| customer_id | string  | Não         | UUID válido — 400 se inválido                          |
| status      | string  | Não         | Um de: Confirmado, Pendente, Finalizado, Cancelado — 400 se inválido |

## Autenticação

- Cookie de sessão Supabase (via `createServerClient`)
- Perfis aceitos: `admin`, `receptionist`, `professional`

## Respostas

### 200 OK — Sucesso

```json
{
  "page": 1,
  "limit": 20,
  "total": 127,
  "appointments": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "customer": {
        "id": "a3f1c820-...",
        "name": "Heloisa Silva",
        "phone": "(11) 99999-8888"
      },
      "service": {
        "id": "b7d2e930-...",
        "name": "Manicure Gel",
        "price": 15000,
        "duration_minutes": 45
      },
      "employee": {
        "id": 3,
        "name": "Michelle Ferreira"
      },
      "start_time": "2026-04-19T13:00:00Z",
      "end_time": "2026-04-19T13:45:00Z",
      "status": "Confirmado",
      "notes": "Cliente preferência de cor rosa",
      "created_at": "2026-04-18T18:00:00Z"
    }
  ]
}
```

> **Nota**: `price` em centavos inteiros (15000 = R$ 150,00). `employee.id` é o `public_id` integer. IDs de `customer` e `service` são UUIDs.

### 400 Bad Request — Parâmetro inválido

```json
{ "error": "validation_error", "details": "date deve estar no formato YYYY-MM-DD" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Comportamento

1. Verificar sessão → 401 se ausente
2. Carregar perfil via `createServiceRoleClient` → 401/403
3. Validar query params → 400 se inválido
4. Se `role === "professional"`: buscar `employees.id WHERE user_id = profile.user_id` → sobrescrever filtro `employee_id`
5. Executar COUNT query com os filtros aplicados para obter `total`
6. Executar DATA query com `LIMIT 20 OFFSET (page-1)*20` e nested selects para customer, service, employee
7. Se `date` informado: converter para bounds UTC usando fuso `America/Sao_Paulo`
8. Retornar 200 com `AppointmentsListResponse`

## Isolamento Multi-Tenant

Todas as queries incluem `AND salon_id = profile.salon_id AND deleted_at IS NULL`.
Profissionais têm `employee_id` forçado para seu próprio UUID — nunca veem agendamentos de outros.
