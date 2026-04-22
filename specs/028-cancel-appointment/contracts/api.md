# API Contract: PATCH /api/appointments/:id/cancel

**Feature**: 028-cancel-appointment | **Date**: 2026-04-22

## Endpoint

```http
PATCH /api/appointments/:id/cancel
```

## Path Parameters

| Parâmetro | Tipo | Validação |
|---|---|---|
| `id` | integer | `z.coerce.number().int().min(1)` |

`id` representa `appointments.public_id`.

## Request Body

Sem body obrigatório.

## Autenticação

- Sessão JWT válida (Supabase)
- Perfis permitidos: `admin`, `receptionist`, `professional`

## Regras de Autorização

- `admin` e `receptionist`: cancelam qualquer agendamento do próprio salão
- `professional`: cancela apenas agendamentos onde é o funcionário responsável

## Response 200

```json
{
  "id": 128,
  "status": "Cancelado",
  "updated_at": "2026-04-19T11:00:00Z"
}
```

## Error Responses

### 400 Bad Request

```json
{ "error": "validation_error", "details": "id inválido" }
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

1. Validar `:id` como inteiro positivo.
2. Validar autenticação e perfil.
3. Buscar agendamento por `public_id + salon_id + deleted_at IS NULL`.
4. Aplicar regra de escopo para `professional` (somente próprios agendamentos).
5. Atualizar status para `Cancelado` e retornar `id,status,updated_at`.
