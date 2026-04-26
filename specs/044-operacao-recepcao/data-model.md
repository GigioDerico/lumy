# Data Model: Operação de Recepção

## Entities

### Appointment (existing — additions only)

The reception feature reads and updates the existing `public.appointments` table.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | uuid | PK | Existing |
| `salon_id` | uuid | NOT NULL, FK → salons | Existing — RLS isolation |
| `customer_id` | uuid | NOT NULL, FK → customers | Existing |
| `service_id` | uuid | NOT NULL, FK → services | Existing |
| `employee_id` | uuid | NOT NULL, FK → employees | Existing |
| `start_time` | timestamptz | NOT NULL | Existing |
| `end_time` | timestamptz | NOT NULL | Existing |
| `status` | text | CHECK ('Confirmado','Pendente','Finalizado','Cancelado') | Existing |
| `notes` | text | | Existing |
| `public_id` | integer | | Existing |
| `deleted_at` | timestamptz | | Existing — soft delete |
| `updated_at` | timestamptz | | Existing |
| **`arrived_at`** | **timestamptz** | **nullable, default NULL** | **NEW — marks client arrival** |

### Virtual / Computed Status Operacional

The UI derives an operational status from `status` + `arrived_at` + `start_time` / `end_time` relative to "now":

| Status Operacional | Regra |
|--------------------|-------|
| `aguardando` | `status = 'Confirmado'` AND `arrived_at IS NULL` AND `start_time >= now()` |
| `chegada_registrada` | `arrived_at IS NOT NULL` AND `status != 'Finalizado'` AND `status != 'Cancelado'` |
| `em_atendimento` | `status = 'Confirmado'` AND `arrived_at IS NOT NULL` AND `now() BETWEEN start_time AND end_time` *(heuristic)* |
| `finalizado` | `status = 'Finalizado'` |
| `cancelado` | `status = 'Cancelado'` |
| `atrasado` | `status = 'Confirmado'` AND `arrived_at IS NULL` AND `start_time < now()` |

> Note: The backend returns raw data; the frontend computes the operational label. This keeps the API stable and avoids brittle state machines in the DB.

## Relationships

```
appointments
├── salon_id → salons.id (tenant)
├── customer_id → customers.id (client name + phone)
├── service_id → services.id (service name + price)
└── employee_id → employees.id (professional name)
```

## State Transitions

```
Confirmado + arrived_at = NULL
    │ POST /chegada
    ▼
Confirmado + arrived_at = timestamp
    │ (professional starts service — out of scope)
    ▼
Finalizado
```

- `Cancelado` appointments block `POST /chegada` → 400 invalid state.
- Soft-deleted appointments (`deleted_at IS NOT NULL`) block `POST /chegada` → 404.
- `arrived_at` can only transition from `NULL` to a timestamp; never reset via this API.

## Validation Rules

1. `salon_id` must match the authenticated user's `profiles.salon_id`.
2. `arrived_at` must be `NULL` before registration (idempotency handled at API layer).
3. `status` must not be `'Cancelado'`.
4. `deleted_at` must be `NULL`.

## RLS Policies (new / updated)

On `public.appointments` (existing policies should already cover SELECT/UPDATE by `salon_id`):

- Ensure `SELECT` policy allows `admin` and `receptionist` roles to read appointments where `salon_id = auth.uid()` (or matching `profiles.salon_id`).
- Ensure `UPDATE` policy allows `admin` and `receptionist` to update `arrived_at` where `salon_id` matches.

If the existing RLS policies already scope by `salon_id` and do not restrict by role, no new policy is needed — the application layer enforces role checks (403).
