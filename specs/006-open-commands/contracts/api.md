# API Contract: Comandas Abertas

**Endpoint**: `GET /api/commands/open`  
**Autenticação**: JWT via cookie de sessão Supabase (obrigatório)  
**Autorização**: `role` em `['admin', 'receptionist']`

---

## Request

```
GET /api/commands/open
Cookie: sb-<ref>-auth-token=<jwt>
```

Sem query parameters nesta versão.

---

## Responses

### 200 OK

```json
{
  "count": 4,
  "open_commands": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "customer": {
        "id": "550e8400-e29b-41d4-a716-446655440010",
        "name": "Heloisa Silva",
        "phone": "(11) 99999-8888"
      },
      "open_time": "2026-04-20T13:30:00.000Z",
      "total_amount": 540.00,
      "items_count": 3
    }
  ]
}
```

**Notas**:
- `count` = total de comandas abertas do salão
- `total_amount` em reais (float); armazenado em centavos no banco
- `open_time` em ISO 8601 UTC
- Ordenado por `open_time` descendente (mais recente primeiro)
- Comandas com `customer_id = null` retornam `customer: null`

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
const { data, error } = await adminClient
  .from('cashier_tickets')
  .select(`
    id,
    open_time,
    total_amount,
    customers ( id, name, phone ),
    cashier_ticket_items!cashier_ticket_id ( id )
  `)
  .eq('salon_id', salonId)
  .eq('is_paid', false)
  .is('deleted_at', null)
  .order('open_time', { ascending: false })
```

---

## Mapeamento raw → resposta

```typescript
type RawRow = {
  id: string
  open_time: string
  total_amount: number
  customers: { id: string; name: string; phone: string | null } | null
  cashier_ticket_items: { id: string }[]
}

const open_commands: OpenCommand[] = (data as unknown as RawRow[] ?? []).map((row) => ({
  id: row.id,
  open_time: row.open_time,
  total_amount: row.total_amount / 100,
  customer: row.customers ?? null,
  items_count: row.cashier_ticket_items.length,
}))
```
