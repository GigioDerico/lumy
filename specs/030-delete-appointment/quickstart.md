# Quickstart: Deletar Agendamento

**Feature**: 030-delete-appointment | **Date**: 2026-04-23

## Cenários de Validação

### 1) Sucesso com admin

```bash
curl -i -X DELETE http://localhost:3000/api/appointments/<appointment-id> \
  --cookie "sb-access-token=<token>; sb-refresh-token=<token>"
```

Esperado:
- `200 OK`
- `{"message":"Agendamento deletado com sucesso"}`

### 2) Sem autenticação

Esperado:
- `401 Unauthorized`
- `{"error":"unauthorized"}`

### 3) Usuário autenticado sem role admin

Esperado:
- `403 Forbidden`
- `{"error":"forbidden"}`

### 4) ID inválido

```bash
curl -i -X DELETE http://localhost:3000/api/appointments/invalid-id \
  --cookie "sb-access-token=<token>; sb-refresh-token=<token>"
```

Esperado:
- `400 Bad Request`
- `{"error":"validation_error", ...}`

### 5) Agendamento inexistente ou já deletado

Esperado:
- `404 Not Found`
- `{"error":"not_found"}`

### 6) Verificação de soft delete

Após deleção bem-sucedida:
- o agendamento não aparece mais em `GET /api/appointments` nem em `GET /api/appointments/today` para os filtros ativos.
