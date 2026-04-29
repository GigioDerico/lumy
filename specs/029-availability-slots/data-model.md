# Data Model: Buscar Disponibilidade (029)

## Entidade de Output: Slot de Disponibilidade

Não persiste no banco — calculado em memória a cada requisição.

```typescript
interface AvailabilitySlot {
  start_time: string;    // ISO 8601 UTC — ex: "2026-04-20T12:00:00.000Z"
  end_time: string;      // ISO 8601 UTC — ex: "2026-04-20T12:45:00.000Z"
  duration_minutes: number; // duração usada no cálculo
}

interface AvailabilityResponse {
  employee_id: number;      // public_id integer de employees
  employee_name: string;
  date: string;             // YYYY-MM-DD (echo do param de entrada)
  available_slots: AvailabilitySlot[];
  total_available: number;  // === available_slots.length
}

interface AvailabilityFilters {
  employee_id: number;       // public_id integer — obrigatório
  date: string;              // YYYY-MM-DD — obrigatório
  service_id?: string;       // UUID de services — opcional
  duration_minutes?: number; // default: 45 — opcional
}
```

## Tabelas consultadas (somente leitura)

### `employees`

| Coluna      | Tipo    | Uso                                                       |
|-------------|---------|-----------------------------------------------------------|
| `id`        | uuid    | FK interna; usada para filtrar appointments               |
| `public_id` | integer | Recebido no query param; identificador externo            |
| `name`      | text    | Retornado em `employee_name`                              |
| `salon_id`  | uuid    | Validação de tenant                                       |
| `deleted_at`| tstz    | Filtro de soft delete                                     |

### `services`

| Coluna              | Tipo    | Uso                                            |
|---------------------|---------|------------------------------------------------|
| `id`                | uuid PK | Recebido em `service_id` query param           |
| `duration_minutes`  | integer | Duração usada para calcular `slot_end`         |
| `salon_id`          | uuid    | Validação de tenant                            |
| `deleted_at`        | tstz    | Filtro de soft delete                          |

### `appointments`

| Coluna        | Tipo   | Uso                                                              |
|---------------|--------|------------------------------------------------------------------|
| `employee_id` | uuid   | UUID interno do employee (FK)                                    |
| `start_time`  | tstz   | Início do agendamento — usado na verificação de sobreposição    |
| `end_time`    | tstz   | Fim do agendamento — usado na verificação de sobreposição       |
| `status`      | text   | Excluir `Cancelado` da verificação                              |
| `deleted_at`  | tstz   | Soft delete — `IS NULL` para agendamentos ativos                |
| `salon_id`    | uuid   | Isolamento de tenant                                             |

## Algoritmo de Geração de Slots

```
INPUT:
  date     = "2026-04-20"
  duration = 45 (minutes)
  employee_id_internal = UUID do funcionário

STEP 1: Definir janela do dia (SP timezone)
  dayStart = Date("2026-04-20T09:00:00-03:00")  → UTC: "2026-04-20T12:00:00Z"
  dayEnd   = Date("2026-04-20T18:00:00-03:00")  → UTC: "2026-04-20T21:00:00Z"

STEP 2: Buscar agendamentos bloqueantes
  busy = appointments WHERE employee_id = UUID
    AND salon_id = profile.salon_id
    AND deleted_at IS NULL
    AND status != 'Cancelado'
    AND start_time >= dayStart
    AND start_time < dayEnd
  ORDER BY start_time ASC

STEP 3: Gerar slots candidatos (a cada 15min)
  slots = []
  current = dayStart  (09:00 SP)
  WHILE current < dayEnd:
    slotEnd = current + duration minutes
    IF slotEnd <= dayEnd:
      IF NOT overlaps(current, slotEnd, busy):
        slots.push({ start_time: current.toISOString(), end_time: slotEnd.toISOString(), duration_minutes })
    current += 15 minutes

STEP 4: Overlap check
  overlaps(slotStart, slotEnd, busy):
    FOR EACH b IN busy:
      IF slotStart < b.end_time AND slotEnd > b.start_time:
        RETURN true
    RETURN false

OUTPUT:
  { employee_id, employee_name, date, available_slots: slots, total_available: slots.length }
```

## Exemplos de Slots Gerados (dia sem agendamentos, duração 45min)

```
09:00–09:45  ✓
09:15–10:00  ✓
09:30–10:15  ✓
...
17:15–18:00  ✓
17:30–18:15  ✗ (ultrapassa 18h — descartado)
17:45–18:30  ✗
```

## Query Params — Validação

| Param              | Tipo    | Obrigat. | Validação                                      |
|--------------------|---------|----------|------------------------------------------------|
| `employee_id`      | integer | ✅        | `z.coerce.number().int().min(1)`               |
| `date`             | string  | ✅        | `/^\d{4}-\d{2}-\d{2}$/`                       |
| `service_id`       | string  | ❌        | `z.string().uuid().optional()`                 |
| `duration_minutes` | integer | ❌        | `z.coerce.number().int().min(1).default(45)`   |
