# Data Model: Deletar Cliente

**Branch**: `011-delete-customer` | **Date**: 2026-04-21

## Tabela Afetada

### `public.customers` (UPDATE)

| Campo        | Tipo        | Ação no DELETE                        |
|--------------|-------------|---------------------------------------|
| `id`         | uuid        | Filtro pelo path param                |
| `salon_id`   | uuid        | Filtro multi-tenant obrigatório       |
| `deleted_at` | timestamptz | **ATUALIZADO**: preenchido com `now()` |

Todos os outros campos permanecem inalterados.

### Registros preservados (sem alteração)

| Tabela              | Relação               | Comportamento |
|---------------------|-----------------------|---------------|
| `appointments`      | `customer_id` FK      | Preservado    |
| `cashier_tickets`   | `customer_id` FK      | Preservado    |

## Transição de Estado

```
Customer
  ├── ativo      (deleted_at IS NULL)     → listagens, buscas, edição, visualização
  └── deletado   (deleted_at IS NOT NULL) → invisível em todas as operações; apenas histórico
```

## Fluxo de Dados

```
DELETE /api/customers/:id
  │
  ├─ Zod: validar id (uuid)                          → 400 se inválido
  ├─ Auth: getUser()                                  → 401 se não autenticado
  ├─ adminClient: SELECT role FROM profiles            → 401 se perfil não encontrado
  │                                                   → 403 se role != 'admin'
  ├─ adminClient: UPDATE customers SET deleted_at     → 0 rows = 404 (não existe ou já deletado)
  │              WHERE id = :id AND salon_id = :sid
  │              AND deleted_at IS NULL
  └─ 200 { message: "Cliente deletado com sucesso" }
```

## Tipos TypeScript

```typescript
interface DeleteCustomerResponse {
  message: string;
}
```
