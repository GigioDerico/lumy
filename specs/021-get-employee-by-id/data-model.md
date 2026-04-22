# Data Model: Buscar Funcionário por ID

**Feature**: 021-get-employee-by-id | **Date**: 2026-04-22

## Entidades Utilizadas

### Employee (`public.employees`)

| Campo | Tipo | Papel no endpoint |
|---|---|---|
| `id` | uuid | ID interno para joins com itens de comanda |
| `public_id` | integer | Identificador público exposto como `id` |
| `salon_id` | uuid | Escopo de multi-tenancy |
| `name` | text | Nome do funcionário |
| `email` | text nullable | E-mail do funcionário |
| `phone` | text nullable | Telefone do funcionário |
| `user_id` | uuid nullable | FK para `auth.users`, usada para mapear `profiles.public_id` |
| `created_at` | timestamptz | Timestamp de criação (UTC na response) |
| `deleted_at` | timestamptz nullable | Soft delete (deve ser `NULL` para retornar) |

### Profile (`public.profiles`)

| Campo | Tipo | Papel no endpoint |
|---|---|---|
| `user_id` | uuid | FK para o usuário autenticável |
| `public_id` | integer | Valor exposto como `user_id` na resposta |

### CashierTicketItem (`public.cashier_ticket_items`)

| Campo | Tipo | Papel no endpoint |
|---|---|---|
| `employee_id` | uuid | Vincula item ao funcionário |
| `service_id` | uuid | Vincula item ao serviço para comissão |
| `price` | integer | Preço do item em centavos |
| `salon_id` | uuid | Isolamento por salão |
| `deleted_at` | timestamptz nullable | Itens não deletados contam nas métricas |

### Service (`public.services`)

| Campo | Tipo | Papel no endpoint |
|---|---|---|
| `id` | uuid | Join com item |
| `commission_rate` | numeric(5,2) | Percentual usado no cálculo da comissão |

## Modelo de Resposta

```ts
interface EmployeeDetail {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  user_id: number | null;
  total_services: number;
  total_commissions: number; // reais
  created_at: string; // ISO UTC
}
```

## Regras de Cálculo

- `total_services`: `COUNT(cashier_ticket_items.id)` para o funcionário, com `cti.deleted_at IS NULL`.
- `total_commissions` (base SQL):
  - `ROUND(SUM(cti.price * (service.commission_rate / 100)))` retornando centavos.
  - Na camada HTTP, converter para reais: `total_commissions_cents / 100`.
- Regra idêntica à Função #20 (listagem de funcionários).

## Input e Validações

- Path param `:id`:
  - `z.coerce.number().int().min(1)`
  - Falha -> `400 { error: "validation_error", details: "id inválido" }`

## Mudanças de Schema

### Nova migration

- `028_create_get_employee_detail.sql`
- Adiciona somente função SQL RPC (`get_employee_detail`), sem alterar tabelas existentes.
