# Contract: GET /api/operacao/recepcao

## Endpoint

```
GET /api/operacao/recepcao
```

## Auth & Authorization

- Requires valid session cookie (Supabase auth).
- Allowed roles: `admin`, `receptionist`.
- Returns `401` if unauthenticated.
- Returns `403` if authenticated but role not in allowed list.

## Request

No query parameters required. Optional filters may be added later (e.g., `?status=Confirmado`).

## Response: 200 OK

```json
{
  "appointments": [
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
      "arrived_at": null,
      "operational_status": "aguardando"
    }
  ],
  "summary": {
    "total": 12,
    "aguardando": 5,
    "chegada_registrada": 2,
    "em_atendimento": 3,
    "finalizados": 1,
    "cancelados": 1
  }
}
```

### Field semantics

- `customer.phone`: may be `null` if customer has no phone on record.
- `operational_status`: computed by backend for consistency, values:
  - `aguardando` — confirmed, no arrival yet, not late.
  - `atrasado` — confirmed, no arrival yet, start_time passed.
  - `chegada_registrada` — arrival marked, not finished/cancelled.
  - `em_atendimento` — arrival marked and currently within start_time..end_time.
  - `finalizado` — status = Finalizado.
  - `cancelado` — status = Cancelado.
- `summary`: counts computed from the returned list.

## Response: 401 Unauthorized

```json
{ "error": "unauthorized" }
```

## Response: 403 Forbidden

```json
{ "error": "forbidden" }
```

## Response: 500 Internal Server Error

```json
{ "error": "internal_server_error" }
```

## Zod Schema (reference)

```ts
const CustomerSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  phone: z.string().nullable(),
});

const ServiceSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});

const ProfessionalSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});

const AppointmentItemSchema = z.object({
  id: z.string().uuid(),
  public_id: z.number(),
  customer: CustomerSchema,
  service: ServiceSchema,
  professional: ProfessionalSchema,
  start_time: z.string().datetime(),
  end_time: z.string().datetime(),
  status: z.enum(["Confirmado", "Pendente", "Finalizado", "Cancelado"]),
  arrived_at: z.string().datetime().nullable(),
  operational_status: z.enum(["aguardando", "atrasado", "chegada_registrada", "em_atendimento", "finalizado", "cancelado"]),
});

const SummarySchema = z.object({
  total: z.number().int(),
  aguardando: z.number().int(),
  chegada_registrada: z.number().int(),
  em_atendimento: z.number().int(),
  finalizados: z.number().int(),
  cancelados: z.number().int(),
});

const GetRecepcaoResponseSchema = z.object({
  appointments: z.array(AppointmentItemSchema),
  summary: SummarySchema,
});
```
