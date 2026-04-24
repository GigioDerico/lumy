# Data Model: Lançar Serviço na Comanda (033)

## Entidades Existentes (somente leitura nesta feature)

### `cashier_tickets` (comanda)

| Coluna          | Tipo        | Constraints                        | Descrição                     |
|-----------------|-------------|-------------------------------------|-------------------------------|
| id              | uuid        | PK, DEFAULT gen_random_uuid()       | Identificador interno         |
| salon_id        | uuid        | NOT NULL, FK → salons(id)           | Isolamento multi-tenant       |
| customer_id     | uuid        | FK → customers(id)                  | Titular da comanda            |
| is_paid         | boolean     | NOT NULL, DEFAULT false             | Status: aberta/fechada        |
| open_time       | timestamptz | NOT NULL, DEFAULT now()             | Data/hora de abertura (UTC)   |
| total_amount    | integer     | NOT NULL, DEFAULT 0                 | Total em **centavos**         |
| payment_method  | text        | NOT NULL, DEFAULT 'dinheiro'        | Forma de pagamento            |
| close_time      | timestamptz | nullable                            | Data/hora de fechamento       |
| deleted_at      | timestamptz | nullable                            | Soft delete                   |
| created_at      | timestamptz | NOT NULL, DEFAULT now()             | Criação do registro           |

**Índice relevante**: `cashier_tickets_salon_open_idx` em `(salon_id, open_time DESC) WHERE is_paid = false AND deleted_at IS NULL`

### `cashier_ticket_items` (itens da comanda)

| Coluna              | Tipo        | Constraints                          | Descrição                     |
|---------------------|-------------|---------------------------------------|-------------------------------|
| id                  | uuid        | PK, DEFAULT gen_random_uuid()         | Identificador interno         |
| cashier_ticket_id   | uuid        | NOT NULL, FK → cashier_tickets(id)    | Comanda a que pertence        |
| salon_id            | uuid        | NOT NULL, FK → salons(id)             | Isolamento multi-tenant       |
| service_id          | uuid        | FK → services(id)                     | Serviço prestado              |
| employee_id         | uuid        | FK → employees(id), nullable          | Profissional responsável      |
| price               | integer     | nullable                              | Preço em **centavos**         |
| deleted_at          | timestamptz | nullable                              | Soft delete                   |
| created_at          | timestamptz | NOT NULL, DEFAULT now()               | Criação do registro           |

## Nova Entidade

### `financial_audit_log` (log de auditoria financeira)

Tabela imutável — apenas INSERT, sem UPDATE ou DELETE.

| Coluna        | Tipo        | Constraints                        | Descrição                                    |
|---------------|-------------|-------------------------------------|----------------------------------------------|
| id            | uuid        | PK, DEFAULT gen_random_uuid()       | Identificador interno                        |
| salon_id      | uuid        | NOT NULL, FK → salons(id)           | Isolamento multi-tenant                      |
| user_id       | uuid        | NOT NULL                            | Usuário autenticado que realizou a ação      |
| action        | text        | NOT NULL                            | Tipo da ação (`add_service`, `pay_ticket`…)  |
| entity_type   | text        | NOT NULL                            | Tipo da entidade (`cashier_ticket_item`…)    |
| entity_id     | uuid        | NOT NULL                            | ID da entidade afetada                       |
| amount_before | integer     | nullable                            | Total da comanda antes da operação (centavos)|
| amount_after  | integer     | nullable                            | Total da comanda após a operação (centavos)  |
| created_at    | timestamptz | NOT NULL, DEFAULT now()             | Timestamp imutável (UTC)                     |

**RLS**: habilitado; sem policies de UPDATE/DELETE.  
**Índice**: `(salon_id, created_at DESC)`.

## Fluxo de Dados

```
Request (reais) → Route Handler → converte para centavos → DB (centavos)
                                                         → Response (reais ÷ 100)
```

```
POST /api/commands/add-service
  ↓ valida customer → cashier_tickets (find-or-create) → cashier_ticket_items (INSERT)
                                                       → cashier_tickets (UPDATE total)
                                                       → financial_audit_log (INSERT)
  ↓ retorna 201 AddServiceResponse
```

## Validações de Negócio

- `customer_id` DEVE pertencer ao `salon_id` do usuário autenticado
- `service_id` DEVE pertencer ao `salon_id` do usuário autenticado e não estar excluído
- `price` DEVE ser ≥ 0 (aceita zero para cortesia)
- Comanda aberta = `is_paid = false AND deleted_at IS NULL`; se múltiplas, usar a mais recente por `open_time DESC`
