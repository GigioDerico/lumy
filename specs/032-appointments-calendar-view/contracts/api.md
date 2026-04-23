# API Contract: Calendar View de Agendamentos

**Feature**: 032-appointments-calendar-view | **Date**: 2026-04-23

## Endpoint

```http
GET /api/appointments/calendar
```

## Query Parameters

| Parâmetro | Tipo | Obrigatório | Regras |
|---|---|---|---|
| `range_start` | `string` | Sim | Formato `YYYY-MM-DD` |
| `range_end` | `string` | Sim | Formato `YYYY-MM-DD`, deve ser `>= range_start` |
| `status` | enum | Não | `Confirmado \| Pendente \| Finalizado \| Cancelado` |
| `employee_id` | `string` | Não | UUID válido; para role `professional` será sobrescrito pelo próprio funcionário |
| `customer_id` | `string` | Não | UUID válido |

## Autenticação

- Sessão JWT válida (Supabase).
- Perfis permitidos: `admin`, `receptionist`, `professional`.

## Regras de Autorização

- `salon_id` do perfil autenticado delimita todos os dados retornados.
- Registros com `deleted_at` preenchido não devem ser retornados.
- Role `professional` só visualiza os próprios agendamentos.

## Response 200

```json
{
  "range_start": "2026-04-21",
  "range_end": "2026-04-27",
  "total": 18,
  "appointments": [
    {
      "id": "5f8e2f63-7b4d-49f5-9f81-3e58a4f4ce44",
      "status": "Confirmado",
      "start_time": "2026-04-23T12:00:00.000Z",
      "end_time": "2026-04-23T12:45:00.000Z",
      "notes": null,
      "created_at": "2026-04-19T10:30:00.000Z",
      "customer": {
        "id": "2f6856db-0f2a-4c2d-b2d5-df9168c82f34",
        "name": "Ana Souza",
        "phone": "(11) 98888-7777"
      },
      "service": {
        "id": 2,
        "name": "Manicure Gel",
        "duration_minutes": 45,
        "price": 150
      },
      "employee": {
        "id": 3,
        "name": "Michelle Ferreira"
      }
    }
  ]
}
```

## Error Responses

### 400 Bad Request

```json
{ "error": "validation_error", "details": "range_start deve estar no formato YYYY-MM-DD" }
```

```json
{ "error": "validation_error", "details": "range_end não pode ser anterior a range_start" }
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

## Integração com Listagem Atual

- `GET /api/appointments` permanece como endpoint paginado da visão `Lista`.
- `GET /api/appointments/calendar` é exclusivo para visão `Calendário` por intervalo.
- Ambas as respostas mantêm estrutura compatível de `appointment` para reuso do popup de detalhes/edição.

## Processamento Esperado

1. Validar autenticação e perfil do usuário.
2. Validar query (`range_start`, `range_end`, filtros opcionais).
3. Resolver perfil do usuário e `salon_id`.
4. Para `professional`, substituir filtro por funcionário próprio.
5. Buscar agendamentos por intervalo (`start_time`) com joins de cliente/serviço/funcionário.
6. Ordenar por `start_time` ascendente para facilitar renderização temporal no calendário.
7. Retornar `200` com intervalo solicitado, total e lista de agendamentos.
