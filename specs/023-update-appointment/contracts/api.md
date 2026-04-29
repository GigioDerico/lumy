# API Contract: PUT /api/appointments/:id

## Endpoint

```
PUT /api/appointments/{id}
Authorization: Bearer <session-token>
Content-Type: application/json
```

**Path param**: `id` — UUID do agendamento (`appointments.id`)

---

## Request Body

Todos os campos são opcionais. Ao menos um deve estar presente.

```typescript
interface UpdateAppointmentRequest {
  start_time?: string;    // ISO 8601 UTC — ex: "2026-04-20T11:00:00Z"
  employee_id?: string;   // UUID interno de employees.id
  status?: "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";
  notes?: string | null;  // null para limpar observações
}
```

> **Nota**: `end_time` NÃO é aceito no body — sempre derivado de `start_time` + duração do serviço.

---

## Respostas

### 200 OK — Atualização bem-sucedida

```json
{
  "id": "uuid-do-agendamento",
  "start_time": "2026-04-20T11:00:00Z",
  "end_time": "2026-04-20T11:45:00Z",
  "employee_id": "uuid-do-employee",
  "status": "Confirmado",
  "notes": "Anotações atualizadas",
  "updated_at": "2026-04-22T14:00:00Z"
}
```

### 400 Bad Request — Validação do body

```json
{ "error": "validation_error", "details": "informe ao menos um campo para atualizar" }
```

```json
{ "error": "validation_error", "details": "start_time deve ser ISO 8601 válido" }
```

```json
{ "error": "validation_error", "details": "id de agendamento inválido" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden — Profissional tentando editar campo proibido

```json
{ "error": "forbidden_field", "details": "profissional não pode alterar start_time ou employee_id" }
```

### 403 Forbidden — Profissional tentando editar agendamento de outro

```json
{ "error": "forbidden" }
```

### 404 Not Found — Agendamento não existe ou pertence a outro salão

```json
{ "error": "not_found" }
```

### 409 Conflict — Conflito de horário

```json
{ "error": "appointment_conflict", "details": "funcionário já possui agendamento neste horário" }
```

### 422 Unprocessable Entity — Agendamento não editável (status terminal)

```json
{ "error": "appointment_not_editable", "details": "agendamentos Cancelados ou Finalizados não podem ter horário ou funcionário alterados" }
```

### 422 Unprocessable Entity — Employee inválido

```json
{ "error": "employee_not_found", "details": "funcionário não encontrado ou não pertence ao salão" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

---

## Regras de Autorização

| Role          | start_time | employee_id | status | notes | Próprio agendamento only? |
|---------------|-----------|-------------|--------|-------|--------------------------|
| admin         | ✅         | ✅           | ✅      | ✅     | Não (todo o salão)       |
| receptionist  | ✅         | ✅           | ✅      | ✅     | Não (todo o salão)       |
| professional  | ❌ (403)   | ❌ (403)     | ✅      | ✅     | Sim                      |

---

## Comportamento por Cenário

### 1. Atualização simples de status (todos os roles)
```
PUT /api/appointments/abc-uuid
{ "status": "Confirmado" }
→ 200 com start_time, end_time, employee_id inalterados
```

### 2. Mudança de horário sem conflito
```
PUT /api/appointments/abc-uuid
{ "start_time": "2026-04-20T14:00:00Z" }
→ 200 com end_time recalculado (start_time + duration_minutes do serviço)
```

### 3. Mudança de horário com conflito
```
PUT /api/appointments/abc-uuid
{ "start_time": "2026-04-20T10:15:00Z" }
→ 409 appointment_conflict
```

### 4. Profissional tenta mudar horário
```
PUT /api/appointments/meu-uuid
{ "start_time": "2026-04-20T14:00:00Z" }
→ 403 forbidden_field
```

### 5. Agendamento finalizado — campo proibido
```
PUT /api/appointments/uuid-finalizado
{ "start_time": "2026-04-20T14:00:00Z" }
→ 422 appointment_not_editable
```

### 6. Body vazio / sem campos válidos
```
PUT /api/appointments/abc-uuid
{}
→ 400 validation_error
```
