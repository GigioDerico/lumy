# Quickstart: Deletar Serviço

**Feature**: 017-delete-service | **Date**: 2026-04-22

## Cenários de Integração

### Cenário 1 — Exclusão bem-sucedida

```
Admin autenticado → DELETE /api/services/42
→ 200 { "message": "Serviço deletado com sucesso" }
→ services table: row public_id=42 tem deleted_at preenchido
→ GET /api/services não retorna mais esse serviço
```

### Cenário 2 — Dupla exclusão (idempotência negativa)

```
Admin autenticado → DELETE /api/services/42  (primeira vez)
→ 200 OK

Admin autenticado → DELETE /api/services/42  (segunda vez)
→ 404 { "error": "not_found" }
```

### Cenário 3 — Serviço de outro salão

```
Admin do salão A → DELETE /api/services/99  (pertence ao salão B)
→ 404 { "error": "not_found" }
```

### Cenário 4 — Recepcionista sem permissão

```
Recepcionista autenticado → DELETE /api/services/10
→ 403 { "error": "forbidden" }
```

### Cenário 5 — Sem autenticação

```
Requisição sem cookie → DELETE /api/services/10
→ 401 { "error": "unauthorized" }
```

### Cenário 6 — ID inválido

```
DELETE /api/services/abc
→ 400 { "error": "validation_error", "details": "id inválido" }

DELETE /api/services/0
→ 400 { "error": "validation_error", "details": "id inválido" }
```

## Efeitos Colaterais

- Registros em `appointments` referenciando o serviço **não são alterados**.
- React Query invalida `["services"]` no `onSuccess` do hook.
- Nenhuma notificação é enviada ao usuário final.
