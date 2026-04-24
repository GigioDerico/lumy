# Data Model: Visualizar Comanda Detalhes (036)

## Feature somente leitura — sem migrations

Esta feature consulta entidades existentes e não altera schema.

## Entidades Consultadas

### `cashier_tickets` (comandas)

Entidade principal da consulta.

| Coluna       | Tipo        | Relevante |
|--------------|-------------|-----------|
| id           | uuid        | Identificador da comanda |
| salon_id     | uuid        | Isolamento multi-tenant |
| customer_id  | uuid / null | Vínculo opcional com cliente |
| open_time    | timestamptz | Horário de abertura |
| total_amount | integer     | Valor total em centavos |
| is_paid      | boolean     | Status de pagamento |
| deleted_at   | timestamptz | Soft delete (filtrar IS NULL) |

### `customers` (clientes)

Usado para preencher o bloco `customer` da resposta.

| Coluna | Tipo        | Relevante |
|--------|-------------|-----------|
| id     | uuid        | FK de `cashier_tickets.customer_id` |
| name   | text        | Nome do cliente |
| phone  | text / null | Telefone |
| email  | text / null | E-mail |

### `cashier_ticket_items` (itens de comanda)

Itens vinculados à comanda.

| Coluna            | Tipo        | Relevante |
|-------------------|-------------|-----------|
| id                | uuid        | Identificador do item |
| cashier_ticket_id | uuid        | FK para comanda |
| service_id        | uuid / null | FK para serviço |
| employee_id       | uuid / null | FK para funcionário |
| price             | integer     | Preço em centavos |
| deleted_at        | timestamptz | Soft delete (filtrar IS NULL) |

### `services` (serviços)

Usado para nome e ID do serviço em cada item.

| Coluna | Tipo | Relevante |
|--------|------|-----------|
| id     | uuid | Identificador do serviço |
| name   | text | Nome do serviço |

### `employees` (funcionários)

Usado para nome e ID do profissional em cada item.

| Coluna | Tipo | Relevante |
|--------|------|-----------|
| id     | uuid | Identificador do funcionário |
| name   | text | Nome do funcionário |

## Fluxo de Dados

```
Auth: JWT → user.id
  ↓
profiles WHERE user_id = user.id → role, salon_id
  → role fora de (admin, cashier) → 403
  ↓
cashier_tickets WHERE id = :id
                 AND salon_id = profile.salon_id
                 AND deleted_at IS NULL
  └── LEFT JOIN customers
  ↓
if not found → 404
  ↓
cashier_ticket_items WHERE cashier_ticket_id = :id
                       AND deleted_at IS NULL
  ├── LEFT JOIN services
  └── LEFT JOIN employees
  ↓
Map: price (centavos) / 100, quantity = 1
  ↓
Response: CommandDetailsResponse
```

## Validações de Negócio

- Apenas `admin` e `cashier` acessam detalhes da comanda.
- Comanda de outro salão não pode ser visualizada.
- Comanda inexistente ou excluída logicamente retorna 404.
- Itens excluídos logicamente não entram no array `items`.
- `customer` pode ser `null` para comandas avulsas.
- `employee` pode ser `null` para itens sem profissional vinculado.
