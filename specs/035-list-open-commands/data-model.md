# Data Model: Listar Comandas Abertas (035)

## Feature somente leitura — sem migrations

Esta feature atualiza o GET handler existente e não requer nenhuma alteração de schema.

## Entidades Consultadas

### `cashier_tickets` (comandas)

Entidade principal da consulta.

| Coluna      | Tipo        | Relevante |
|-------------|-------------|-----------|
| id          | uuid        | `id` da comanda na resposta |
| salon_id    | uuid        | Isolamento multi-tenant — filtrar por `profile.salon_id` |
| customer_id | uuid        | FK para `customers`; pode ser `NULL` (comanda avulsa) |
| is_paid     | boolean     | Filtro principal: `is_paid = false` |
| open_time   | timestamptz | Ordenação DESC; `open_time` na resposta |
| total_amount| integer     | Valor em **centavos** → dividir por 100 na resposta |
| deleted_at  | timestamptz | Soft delete — filtrar `IS NULL` |

### `customers` (clientes)

Usado para: obter `id`, `name` e `phone` do cliente associado à comanda.

| Coluna | Tipo        | Relevante |
|--------|-------------|-----------|
| id     | uuid        | `customer.id` na resposta |
| name   | text        | `customer.name` na resposta |
| phone  | text / null | `customer.phone` na resposta (pode ser null) |

### `cashier_ticket_items` (itens de comanda)

Usado para: calcular `items_count` (apenas itens não excluídos).

| Coluna      | Tipo        | Relevante |
|-------------|-------------|-----------|
| id          | uuid        | Identificador do item (usado apenas para contagem) |
| cashier_ticket_id | uuid  | FK para `cashier_tickets` |
| deleted_at  | timestamptz | Filtrar `IS NULL` para excluir itens soft-deleted do count |

## Fluxo de Dados

```
Auth: JWT → user.id
  ↓
profiles WHERE user_id = user.id → role, salon_id
  → role NOT IN (admin, receptionist) → 403
  ↓
cashier_tickets WHERE salon_id = profile.salon_id
                   AND is_paid = false
                   AND deleted_at IS NULL
  └── LEFT JOIN customers → id, name, phone (nullable)
  └── LEFT JOIN cashier_ticket_items → id, deleted_at
  ↓
Map: total_amount (centavos) / 100 → reais
Count: items_count = cashier_ticket_items.filter(item => !item.deleted_at).length
  ↓
ORDER BY open_time DESC
  ↓
Response: OpenCommandsResponse { count, open_commands[] }
```

## Validações de Negócio

- Somente `admin` e `receptionist` podem acessar → 403 para outros papéis
- Comandas com `deleted_at IS NOT NULL` são excluídas silenciosamente
- `customer` pode ser `null` — comandas avulsas são válidas
- Itens com `deleted_at IS NOT NULL` NÃO são contados em `items_count`
- `total_amount` em centavos no banco → reais (÷ 100) na resposta
