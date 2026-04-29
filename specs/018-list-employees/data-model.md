# Data Model: Listar Funcionários

**Feature**: 018-list-employees | **Date**: 2026-04-22

## Entidades Afetadas

### Employee (tabela `employees`)

Alterações via migration: adicionar colunas `email`, `phone`, `user_id`, `public_id`.

| Campo      | Tipo                                  | Regras                                              |
|------------|---------------------------------------|-----------------------------------------------------|
| id         | uuid PK                               | Interno; não exposto na API                         |
| public_id  | integer GENERATED ALWAYS AS IDENTITY  | Identificador público na API                        |
| salon_id   | uuid FK → salons                      | Multi-tenant; obrigatório no filtro da query        |
| name       | text NOT NULL                         | Nome completo do funcionário                        |
| email      | text nullable                         | E-mail de contato                                   |
| phone      | text nullable                         | Telefone de contato                                 |
| user_id    | uuid FK → auth.users nullable         | Conta de acesso associada (opcional)                |
| deleted_at | timestamptz nullable                  | NULL = ativo; soft delete                           |
| created_at | timestamptz DEFAULT now()             | Data de cadastro; usado para ordenação DESC         |

### CashierTicketItem (tabela `cashier_ticket_items`)

Alterações via migration: adicionar colunas para suporte às métricas de funcionário.

| Campo             | Tipo                      | Regras                                         |
|-------------------|---------------------------|------------------------------------------------|
| employee_id       | uuid FK → employees(id) nullable | Funcionário que executou o serviço       |
| service_id        | uuid FK → services(id) nullable  | Serviço prestado                         |
| price             | integer nullable          | Preço cobrado em centavos                      |

## Métricas Calculadas (via RPC)

```sql
total_services    = COUNT(cti.id) FILTER (WHERE cti.employee_id = e.id)
total_commissions = COALESCE(
  SUM(cti.price * (s.commission_rate / 100.0)),
  0
) -- retornado em reais (dividido por 100 no handler)
```

## Função RPC

```sql
get_employees_list(
  p_salon_id uuid,
  p_search   text,
  p_limit    integer,
  p_offset   integer
) RETURNS jsonb
-- Retorna: { employees: [...], total_count: bigint }
```

## Validações de Query Params

| Parâmetro | Tipo    | Validação                               | Padrão |
|-----------|---------|-----------------------------------------|--------|
| page      | integer | `z.coerce.number().int().min(1)`        | 1      |
| limit     | integer | `z.coerce.number().int().min(1).max(100)` | 20   |
| search    | string  | `z.string().default("")`                | ""     |

## Shape da Response

```typescript
interface Employee {
  id:                number;     // public_id
  name:              string;
  email:             string | null;
  phone:             string | null;
  user_id:           string | null; // uuid
  total_services:    number;
  total_commissions: number;     // em reais
  created_at:        string;     // ISO 8601
}

interface EmployeesResponse {
  page:      number;
  limit:     number;
  total:     number;
  pages:     number;
  employees: Employee[];
}
```
