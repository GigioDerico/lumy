# Data Model: Listar Agendamentos

**Feature**: 022-list-appointments | **Date**: 2026-04-22

## Entidades Afetadas

### Appointment (tabela `appointments`)

Alteração via migration 029: adicionar coluna `notes`.

| Campo       | Tipo                  | Observação                                         |
|-------------|----------------------|----------------------------------------------------|
| id          | uuid PK              | Identificador externo (UUID, consistente com `today`) |
| salon_id    | uuid NOT NULL        | Filtro multi-tenant obrigatório                    |
| customer_id | uuid NOT NULL        | FK → customers.id                                  |
| service_id  | uuid NOT NULL        | FK → services.id                                   |
| employee_id | uuid NOT NULL        | FK → employees.id                                  |
| status      | text NOT NULL        | CHECK: Confirmado, Pendente, Finalizado, Cancelado  |
| start_time  | timestamptz NOT NULL | Usado no filtro por data (fuso SP)                 |
| end_time    | timestamptz NOT NULL | Incluído na response                               |
| notes       | text NULL            | **NOVO** via migration 029                         |
| deleted_at  | timestamptz NULL     | NULL = ativo; filtro WHERE deleted_at IS NULL       |
| created_at  | timestamptz NOT NULL | Incluído na response                               |

### Customer (tabela `customers`) — somente leitura

Retornado embutido no agendamento.

| Campo | Tipo   | Retornado |
|-------|--------|-----------|
| id    | uuid   | Sim       |
| name  | text   | Sim       |
| phone | text   | Sim       |

### Service (tabela `services`) — somente leitura

Retornado embutido no agendamento.

| Campo            | Tipo    | Retornado |
|------------------|---------|-----------|
| id               | uuid    | Sim       |
| name             | text    | Sim       |
| price            | integer | Sim (centavos) |
| duration_minutes | integer | Sim       |

### Employee (tabela `employees`) — somente leitura

Retornado embutido; `public_id` integer usado como id externo do funcionário.

| Campo     | Tipo    | Retornado |
|-----------|---------|-----------|
| id        | uuid    | Não (interno) |
| public_id | integer | Sim (como `id` na response) |
| name      | text    | Sim       |

## Migration desta feature

| Arquivo | Operação |
|---------|----------|
| `029_appointments_add_notes.sql` | `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS notes text;` |

## Filtros e Validação

```
page         → z.coerce.number().int().min(1).default(1)
date         → z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() — converte para bounds UTC (fuso SP)
employee_id  → z.string().uuid().optional() — sobrescrito para "professional" pelo próprio UUID
customer_id  → z.string().uuid().optional()
status       → z.enum(["Confirmado","Pendente","Finalizado","Cancelado"]).optional()
```

## Lógica de Acesso por Papel

```
role = "admin" | "receptionist"
  → Filtros opcionais normais

role = "professional"
  → SELECT employees.id WHERE user_id = profile.user_id AND salon_id = profile.salon_id
  → employee_id = employees.id (ignora query param)
```

## Response Shape

```typescript
interface AppointmentListItem {
  id:         string;           // UUID do agendamento
  customer:   { id: string; name: string; phone: string | null };
  service:    { id: string; name: string; price: number; duration_minutes: number }; // price em centavos
  employee:   { id: number; name: string };  // id = public_id integer
  start_time: string;           // ISO 8601 UTC
  end_time:   string;           // ISO 8601 UTC
  status:     "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";
  notes:      string | null;
  created_at: string;           // ISO 8601 UTC
}

interface AppointmentsListResponse {
  page:         number;
  limit:        number;         // fixo: 20
  total:        number;
  appointments: AppointmentListItem[];
}
```
