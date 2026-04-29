# API Contract: Agendamentos do Dia

**Endpoint**: `GET /api/appointments/today`  
**Autenticação**: JWT via cookie de sessão Supabase (obrigatório)  
**Autorização**: `role` em `['admin', 'professional', 'receptionist']`

---

## Request

```
GET /api/appointments/today
GET /api/appointments/today?employee_id=<uuid>
GET /api/appointments/today?status=Confirmado
GET /api/appointments/today?employee_id=<uuid>&status=Pendente
Cookie: sb-<ref>-auth-token=<jwt>
```

### Query Parameters

| Parâmetro | Tipo | Obrigatório | Validação |
|-----------|------|-------------|-----------|
| `employee_id` | UUID (string) | Não | Formato UUID v4 válido |
| `status` | string | Não | Um de: `Confirmado`, `Pendente`, `Finalizado`, `Cancelado` |

---

## Responses

### 200 OK

```json
{
  "count": 8,
  "appointments": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "customer": {
        "id": "550e8400-e29b-41d4-a716-446655440010",
        "name": "Heloisa Silva",
        "phone": "(11) 99999-8888"
      },
      "service": {
        "id": "550e8400-e29b-41d4-a716-446655440005",
        "name": "Manicure Gel",
        "duration_minutes": 45,
        "price": 150.00
      },
      "employee": {
        "id": "550e8400-e29b-41d4-a716-446655440003",
        "name": "Michelle Ferreira"
      },
      "start_time": "2026-04-20T13:00:00.000Z",
      "end_time": "2026-04-20T13:45:00.000Z",
      "status": "Confirmado"
    }
  ]
}
```

**Notas**:
- `count` reflete o total após aplicação dos filtros
- `price` em reais (float); armazenado em centavos no banco, convertido pelo sistema
- `start_time` / `end_time` em ISO 8601 UTC
- Agendamentos ordenados por `start_time` ascendente
- "Hoje" calculado em UTC-3 (Brasília)

### 400 Bad Request — status inválido

```json
{ "error": "invalid_status", "message": "Status deve ser um de: Confirmado, Pendente, Finalizado, Cancelado" }
```

### 400 Bad Request — employee_id inválido

```json
{ "error": "invalid_employee_id", "message": "employee_id deve ser um UUID válido" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

---

## Query Supabase JS

```typescript
const { gte, lt } = getSpDayBoundsUTC() // hoje em UTC-3

let query = adminClient
  .from('appointments')
  .select(`
    id,
    status,
    start_time,
    end_time,
    customers ( id, name, phone ),
    services  ( id, name, duration_minutes, price ),
    employees ( id, name )
  `)
  .eq('salon_id', salonId)
  .is('deleted_at', null)
  .gte('start_time', gte)
  .lt('start_time', lt)
  .order('start_time', { ascending: true })

if (employeeId) query = query.eq('employee_id', employeeId)
if (status)     query = query.eq('status', status)

const { data, error } = await query
```

---

## Cálculo de timezone (UTC-3 fixo)

```typescript
function getSpDayBoundsUTC(): { gte: string; lt: string } {
  const spDateStr = new Date().toLocaleDateString('sv', {
    timeZone: 'America/Sao_Paulo',
  }) // "2026-04-20"
  const todayStart = new Date(`${spDateStr}T00:00:00-03:00`)
  const todayEnd   = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000)
  return { gte: todayStart.toISOString(), lt: todayEnd.toISOString() }
}
```

---

## Mapeamento raw → resposta

```typescript
const appointments = (data ?? []).map((row) => ({
  id: row.id,
  status: row.status,
  start_time: row.start_time,
  end_time: row.end_time,
  customer: row.customers,
  service: {
    ...row.services,
    price: row.services.price / 100,
  },
  employee: row.employees,
}))
```
