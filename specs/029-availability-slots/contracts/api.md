# API Contract: GET /api/availability

## Endpoint

```
GET /api/availability?employee_id={id}&date={YYYY-MM-DD}[&service_id={uuid}][&duration_minutes={n}]
Authorization: Bearer <session-token>
```

---

## Query Parameters

| Param              | Tipo    | Obrigatório | Descrição                                          |
|--------------------|---------|-------------|----------------------------------------------------|
| `employee_id`      | integer | ✅           | `public_id` do funcionário                         |
| `date`             | string  | ✅           | Data no formato YYYY-MM-DD                         |
| `service_id`       | UUID    | ❌           | Se informado, usa `duration_minutes` do serviço    |
| `duration_minutes` | integer | ❌           | Duração em minutos (default: 45; mín: 1)           |

**Prioridade de duração**: `service_id` > `duration_minutes` > padrão 45 min.

---

## Respostas

### 200 OK — Slots disponíveis

```json
{
  "employee_id": 3,
  "employee_name": "Michelle Ferreira",
  "date": "2026-04-20",
  "available_slots": [
    {
      "start_time": "2026-04-20T12:00:00.000Z",
      "end_time": "2026-04-20T12:45:00.000Z",
      "duration_minutes": 45
    },
    {
      "start_time": "2026-04-20T12:15:00.000Z",
      "end_time": "2026-04-20T13:00:00.000Z",
      "duration_minutes": 45
    }
  ],
  "total_available": 2
}
```

> **Nota**: `start_time` e `end_time` em UTC. 09h–18h SP = 12h–21h UTC (offset -03:00).

### 200 OK — Dia sem disponibilidade

```json
{
  "employee_id": 3,
  "employee_name": "Michelle Ferreira",
  "date": "2026-04-20",
  "available_slots": [],
  "total_available": 0
}
```

### 400 Bad Request — Parâmetros inválidos

```json
{ "error": "validation_error", "details": "employee_id é obrigatório" }
```

```json
{ "error": "validation_error", "details": "date deve estar no formato YYYY-MM-DD" }
```

```json
{ "error": "validation_error", "details": "duration_minutes deve ser maior que zero" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 404 Not Found — Funcionário não existe no salão

```json
{ "error": "not_found" }
```

### 404 Not Found — Serviço não existe no salão

```json
{ "error": "service_not_found" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

---

## Exemplos de Requisição

### Disponibilidade com serviço específico
```
GET /api/availability?employee_id=3&date=2026-04-20&service_id=uuid-do-servico
→ 200 com slots de duração = service.duration_minutes
```

### Disponibilidade com duração customizada
```
GET /api/availability?employee_id=3&date=2026-04-20&duration_minutes=60
→ 200 com slots de 60 minutos
```

### Disponibilidade padrão (45min)
```
GET /api/availability?employee_id=3&date=2026-04-20
→ 200 com slots de 45 minutos
```

### Parâmetro obrigatório ausente
```
GET /api/availability?employee_id=3
→ 400 validation_error (date ausente)
```

### Funcionário de outro salão
```
GET /api/availability?employee_id=99&date=2026-04-20
→ 404 not_found
```
