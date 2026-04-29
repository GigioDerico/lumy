# Contract: POST /api/operacao/recepcao/chegada

## Endpoint

```
POST /api/operacao/recepcao/chegada
```

## Auth & Authorization

- Requires valid session cookie (Supabase auth).
- Allowed roles: `admin`, `receptionist`.
- Returns `401` if unauthenticated.
- Returns `403` if authenticated but role not in allowed list.

## Request Body

```json
{
  "appointment_id": "uuid"
}
```

### Validation

- `appointment_id`: required, valid UUID.
- Returns `400` with `error: "validation_error"` and `details` array if payload invalid.

## Response: 200 OK — Success

```json
{
  "id": "uuid",
  "public_id": 123,
  "customer": {
    "id": "uuid",
    "name": "Maria Silva",
    "phone": "+5511987654321"
  },
  "service": {
    "id": "uuid",
    "name": "Corte Feminino"
  },
  "professional": {
    "id": "uuid",
    "name": "Ana Paula"
  },
  "start_time": "2026-04-26T14:00:00.000Z",
  "end_time": "2026-04-26T15:00:00.000Z",
  "status": "Confirmado",
  "arrived_at": "2026-04-26T13:55:00.000Z",
  "operational_status": "chegada_registrada",
  "registered_at": "2026-04-26T13:55:00.000Z"
}
```

## Response: 200 OK — Idempotent (already arrived)

If the appointment already has `arrived_at` set, return the current state with HTTP 200 (idempotent success):

```json
{
  "id": "uuid",
  ...,
  "arrived_at": "2026-04-26T13:50:00.000Z",
  "operational_status": "chegada_registrada",
  "registered_at": "2026-04-26T13:50:00.000Z"
}
```

> The `registered_at` field in the response is always the existing `arrived_at` timestamp.

## Response: 400 Bad Request

```json
{ "error": "validation_error", "details": [{"path": "appointment_id", "message": "Invalid UUID"}] }
```

Or for invalid state:

```json
{ "error": "invalid_state", "message": "Appointment is cancelled" }
```

## Response: 401 Unauthorized

```json
{ "error": "unauthorized" }
```

## Response: 403 Forbidden

```json
{ "error": "forbidden" }
```

## Response: 404 Not Found

```json
{ "error": "appointment_not_found" }
```

Returned when:
- `appointment_id` does not exist.
- Appointment is soft-deleted (`deleted_at IS NOT NULL`).
- Appointment belongs to a different salon (tenant isolation).

## Response: 500 Internal Server Error

```json
{ "error": "internal_server_error" }
```

## Zod Schema (reference)

```ts
const PostChegadaBodySchema = z.object({
  appointment_id: z.string().uuid(),
});

const PostChegadaResponseSchema = AppointmentItemSchema; // same shape as GET item
```
