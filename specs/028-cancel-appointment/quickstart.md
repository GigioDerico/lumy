# Quickstart: Cancelar Agendamento

**Feature**: 028-cancel-appointment | **Date**: 2026-04-22

## Cenários de Validação

### 1) Sucesso com admin

```bash
curl -i -X PATCH http://localhost:3000/api/appointments/128/cancel \
  --cookie "sb-access-token=<token>; sb-refresh-token=<token>"
```

Esperado:
- `200 OK`
- `{"id":128,"status":"Cancelado","updated_at":"..."}`

### 2) Sucesso com receptionist

Mesmo comportamento do admin para agendamento do mesmo salão.

### 3) Sucesso com professional no próprio agendamento

Esperado:
- `200 OK`

### 4) Professional tentando cancelar agendamento de outro funcionário

Esperado:
- `403 Forbidden`
- `{"error":"forbidden"}`

### 5) ID inválido

```bash
curl -i -X PATCH http://localhost:3000/api/appointments/abc/cancel \
  --cookie "sb-access-token=<token>; sb-refresh-token=<token>"
```

Esperado:
- `400 Bad Request`
- `{"error":"validation_error","details":"id inválido"}`

### 6) Sem autenticação

Esperado:
- `401 Unauthorized`

### 7) Agendamento inexistente

Esperado:
- `404 Not Found`

### 8) Agendamento já Cancelado

Esperado:
- `200 OK`
- status permanece `Cancelado`

### 9) Agendamento Finalizado

Esperado:
- `200 OK`
- status alterado para `Cancelado`
