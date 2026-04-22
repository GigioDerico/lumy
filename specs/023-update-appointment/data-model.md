# Data Model: Atualizar Agendamento (023)

## Tabela: `appointments` (existente — migration 006 + 029)

| Coluna         | Tipo         | Notas                                               |
|----------------|--------------|-----------------------------------------------------|
| `id`           | uuid PK      | Identificador do agendamento na rota PUT            |
| `salon_id`     | uuid NOT NULL| Isolamento multi-tenant                             |
| `customer_id`  | uuid NOT NULL| Não editável por esta rota                          |
| `service_id`   | uuid NOT NULL| Não editável; duração buscada para recalc end_time  |
| `employee_id`  | uuid NOT NULL| Editável (UUID interno de `employees.id`)           |
| `start_time`   | timestamptz  | Editável; recalcula `end_time` automaticamente      |
| `end_time`     | timestamptz  | Derivado; NÃO aceito no body                        |
| `status`       | text         | CHECK: Confirmado, Pendente, Finalizado, Cancelado  |
| `notes`        | text NULL    | Editável; adicionado na migration 029               |
| `deleted_at`   | timestamptz  | Soft delete; NULL = ativo                           |
| `created_at`   | timestamptz  | Imutável                                            |
| `updated_at`   | timestamptz  | **A ser adicionado na migration 030 desta feature** |

## Migration 030: `030_appointments_add_updated_at.sql`

```sql
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS set_updated_at ON public.appointments;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
```

## Tabela: `services` (referência — para recalc end_time)

| Coluna              | Tipo    | Uso nesta feature                       |
|---------------------|---------|-----------------------------------------|
| `id`                | uuid PK | Join via `appointments.service_id`      |
| `duration_minutes`  | integer | Usado para calcular `end_time`          |

## Tabela: `employees` (referência — validação)

| Coluna      | Tipo    | Uso nesta feature                                    |
|-------------|---------|------------------------------------------------------|
| `id`        | uuid PK | FK de `appointments.employee_id`; usado no body      |
| `public_id` | integer | **NÃO** usado no body desta rota; apenas na listagem |
| `salon_id`  | uuid    | Validar que employee pertence ao salão               |
| `deleted_at`| tstz    | Validar que employee está ativo                      |
| `user_id`   | uuid    | Resolução de employee para role "professional"       |

## Campos editáveis vs imutáveis

| Campo         | Editável | Quem pode editar              | Observação                          |
|---------------|----------|-------------------------------|-------------------------------------|
| `start_time`  | ✅        | admin, receptionist           | Profissional: 403                   |
| `employee_id` | ✅        | admin, receptionist           | Profissional: 403; deve ser UUID    |
| `status`      | ✅        | admin, receptionist, professional | Todos os roles                  |
| `notes`       | ✅        | admin, receptionist, professional | Todos os roles                  |
| `end_time`    | ❌        | nenhum                        | Derivado de start_time + duração    |
| `customer_id` | ❌        | nenhum                        | Fora de escopo desta rota           |
| `service_id`  | ❌        | nenhum                        | Fora de escopo desta rota           |

## Shape da resposta (200 OK)

```typescript
interface UpdatedAppointment {
  id: string;           // UUID
  start_time: string;   // ISO 8601 UTC
  end_time: string;     // ISO 8601 UTC (recalculado)
  employee_id: string;  // UUID interno de employees.id
  status: AppointmentStatus;
  notes: string | null;
  updated_at: string;   // ISO 8601 UTC
}
```

## Lógica de conflito de horário

Verificação necessária quando `start_time` ou `employee_id` são alterados:

```
overlap = existing.start_time < new_end_time
       AND existing.end_time > new_start_time
       AND existing.id != appointment_id        (exclui o próprio)
       AND existing.employee_id = target_employee_id
       AND existing.deleted_at IS NULL
       AND existing.status != 'Cancelado'
```

Se houver qualquer resultado: retornar 409 `appointment_conflict`.

## Estados e transições

| Status atual  | start_time/employee_id editável? | status/notes editável? |
|---------------|----------------------------------|------------------------|
| Confirmado    | ✅ (admin/recep)                  | ✅                      |
| Pendente      | ✅ (admin/recep)                  | ✅                      |
| Finalizado    | ❌ → 422                          | ✅                      |
| Cancelado     | ❌ → 422                          | ✅                      |
