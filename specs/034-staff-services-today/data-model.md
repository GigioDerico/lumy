# Data Model: Listar Serviços do Dia (034)

## Feature somente leitura — sem migrations

Esta feature consulta tabelas existentes e não requer nenhuma alteração de schema.

## Entidades Consultadas

### `employees` (funcionários)

Usado para: lookup por `public_id` → obter `id` (UUID interno) e `name`; verificar `user_id` para controle de acesso de profissionais.

| Coluna      | Tipo        | Relevante |
|-------------|-------------|-----------|
| id          | uuid        | FK para `cashier_ticket_items.employee_id` |
| salon_id    | uuid        | Isolamento multi-tenant |
| public_id   | integer     | Parâmetro `:id` da rota (GENERATED ALWAYS AS IDENTITY) |
| name        | text        | `employee_name` na resposta |
| user_id     | uuid        | Verifica autoria para papel `professional` |
| deleted_at  | timestamptz | Soft delete — filtrar `IS NULL` |

### `cashier_ticket_items` (itens de comanda)

Entidade principal da consulta.

| Coluna              | Tipo        | Relevante |
|---------------------|-------------|-----------|
| id                  | uuid        | `id` do item na resposta |
| cashier_ticket_id   | uuid        | `comanda_id` na resposta; FK para `cashier_tickets` |
| salon_id            | uuid        | Isolamento implícito (via employee do salão) |
| employee_id         | uuid        | Filtro principal da query |
| service_id          | uuid        | FK para `services` → `service_name` |
| price               | integer     | Preço em **centavos** → dividir por 100 na resposta |
| created_at          | timestamptz | Filtro de data (janela do dia SP); ordenação ASC |
| deleted_at          | timestamptz | Filtrar `IS NULL` |

### `cashier_tickets` (comandas)

Usado para: obter `customer_id` → JOIN com `customers`.

| Coluna      | Tipo | Relevante |
|-------------|------|-----------|
| id          | uuid | FK de `cashier_ticket_items.cashier_ticket_id` |
| customer_id | uuid | FK para `customers` → `customer_name` |

### `services` (catálogo de serviços)

Usado para: obter `name` → `service_name` na resposta.

| Coluna | Tipo | Relevante |
|--------|------|-----------|
| id     | uuid | FK de `cashier_ticket_items.service_id` |
| name   | text | `service_name` na resposta |

### `customers` (clientes)

Usado para: obter `name` → `customer_name` na resposta.

| Coluna | Tipo | Relevante |
|--------|------|-----------|
| id     | uuid | FK de `cashier_tickets.customer_id` |
| name   | text | `customer_name` na resposta |

## Fluxo de Dados

```
Params: employee public_id (integer)
  ↓
employees WHERE public_id = :id AND salon_id = profile.salon_id
  ↓
cashier_ticket_items WHERE employee_id = employee.id
                         AND created_at ∈ [dayStart, dayEnd)
                         AND deleted_at IS NULL
  ├── JOIN services → service_name
  └── JOIN cashier_tickets → JOIN customers → customer_name
  ↓
Map: price (centavos) / 100 → reais
Aggregate: total_services = count, total_value = sum(price) / 100
  ↓
Response: StaffServicesTodayResponse
```

## Validações de Negócio

- `public_id` DEVE ser inteiro positivo ≥ 1; inválido → 400
- Employee DEVE pertencer ao `salon_id` do usuário autenticado → 404 se não encontrado
- Profissional autenticado DEVE ter `user_id` igual ao `employee.user_id` → 403 se diferente
- Itens com `deleted_at IS NOT NULL` são excluídos silenciosamente
- Itens com `price IS NULL` contribuem 0 para `total_value`
