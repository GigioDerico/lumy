# API Contract: DELETE /api/appointments/:id

**Feature**: 030-delete-appointment | **Date**: 2026-04-23

## Endpoint

```http
DELETE /api/appointments/:id
```

## Path Parameters

| Parâmetro | Tipo | Validação |
|---|---|---|
| `id` | string | mesmo formato aceito no handler atual de `appointments/[id]` |

## Request Body

Sem body obrigatório.

## Autenticação

- Sessão JWT válida (Supabase)
- Role permitida: `admin`

## Regras de Autorização

- Apenas usuários `admin` podem deletar agendamentos.
- O agendamento deve pertencer ao `salon_id` do usuário autenticado.

## Response 200

```json
{
  "message": "Agendamento deletado com sucesso"
}
```

## Error Responses

### 400 Bad Request

```json
{ "error": "validation_error", "details": "id de agendamento inválido" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 404 Not Found

```json
{ "error": "not_found" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Processamento Esperado

1. Validar `:id`.
2. Validar autenticação e perfil admin.
3. Executar soft delete (`deleted_at = NOW()`) no agendamento com escopo por `salon_id` e `deleted_at IS NULL`.
4. Se nenhum registro for afetado, retornar `404 not_found`.
5. Se sucesso, retornar `200` com mensagem de sucesso.
