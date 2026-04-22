# Data Model: Deletar Serviço

**Feature**: 017-delete-service | **Date**: 2026-04-22

## Entidades Afetadas

### Service (tabela `services`)

Nenhuma alteração de schema — a coluna `deleted_at` já existe.

| Campo       | Tipo                     | Regras                                        |
|-------------|--------------------------|-----------------------------------------------|
| id          | uuid (PK interno)        | Gerado pelo banco; não exposto na API         |
| public_id   | integer (identificador público) | Usado nas rotas da API (`/api/services/:id`) |
| salon_id    | uuid (FK → salons)       | Isolamento multi-tenant; obrigatório no filtro |
| deleted_at  | timestamptz nullable     | NULL = ativo; preenchido = excluído (soft delete) |

### Estado do Serviço

```
Ativo (deleted_at IS NULL)
    │
    └── DELETE /api/services/:id ──▶ Excluído (deleted_at = NOW() UTC)
```

## Operação de Soft Delete

```sql
UPDATE services
SET deleted_at = NOW()
WHERE public_id = :id
  AND salon_id  = :salon_id
  AND deleted_at IS NULL
RETURNING id;
```

- Retorna `id` apenas se o UPDATE afetou exatamente 1 linha.
- `data.length === 0` → 404 Not Found.
- Registros relacionados (agendamentos, histórico financeiro) **não são afetados**.

## Entidades Relacionadas (somente leitura)

| Tabela        | Relacionamento                    | Comportamento na exclusão |
|---------------|-----------------------------------|---------------------------|
| appointments  | FK services(id) ON DELETE SET NULL | Não alterado              |
| financial_log | referência ao serviço             | Preservado integralmente  |

## Invariantes

- Um serviço com `deleted_at IS NOT NULL` não aparece em nenhuma listagem ativa.
- A exclusão é restrita ao `salon_id` do admin autenticado.
- Dois admins excluindo simultaneamente: apenas o primeiro UPDATE afeta linha; o segundo recebe 404.
