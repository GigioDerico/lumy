# Quickstart: Criar Serviço

**Branch**: `015-create-service` | **Date**: 2026-04-21

## Cenários de Integração

### Cenário 1 — Criação bem-sucedida (admin)

```bash
curl -X POST http://localhost:3000/api/services \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Manicure Gel",
    "description": "Manicure com revestimento de gel",
    "price": 150.00,
    "duration_minutes": 45,
    "commission_rate": 30.00,
    "category_id": 2,
    "active": true
  }'
# → 201 com id inteiro, created_at e dados persistidos
```

### Cenário 2 — Sem autenticação

```bash
curl -X POST http://localhost:3000/api/services \
  -H "Content-Type: application/json" \
  -d '{"name":"Manicure Gel","price":150,"duration_minutes":45,"commission_rate":30}'
# → 401 { "error": "unauthorized" }
```

### Cenário 3 — Usuário não admin

```bash
curl -X POST http://localhost:3000/api/services \
  -H "Cookie: sb-<project>-auth-token=<JWT-receptionist>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Manicure Gel","price":150,"duration_minutes":45,"commission_rate":30}'
# → 403 { "error": "forbidden" }
```

### Cenário 4 — Duplicidade de nome no mesmo salão

```bash
curl -X POST http://localhost:3000/api/services \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{"name":"MANICURE GEL","price":150,"duration_minutes":45,"commission_rate":30,"active":true}'
# → 409 { "error": "duplicate_name" }
```

### Cenário 5 — Categoria inválida

```bash
curl -X POST http://localhost:3000/api/services \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Spa Mãos","price":120,"duration_minutes":40,"commission_rate":25,"category_id":99999}'
# → 400 { "error": "validation_error" }
```

### Cenário 6 — Preço com mais de 2 casas

```bash
curl -X POST http://localhost:3000/api/services \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Spa Pés","price":99.999,"duration_minutes":35,"commission_rate":20}'
# → 400 { "error": "validation_error" }
```

### Cenário 7 — Criação com `active=false`

```bash
curl -X POST http://localhost:3000/api/services \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Massagem VIP","price":250,"duration_minutes":90,"commission_rate":35,"active":false}'
# → 201 com active=false
```

## Referência de Implementação

### Migration: `supabase/migrations/019_services_active_name_unique_per_salon.sql`

```sql
CREATE UNIQUE INDEX IF NOT EXISTS services_salon_name_active_unique_idx
  ON public.services (salon_id, LOWER(name))
  WHERE deleted_at IS NULL AND active = true;
```

### Route Handler: `app/api/services/route.ts`

```typescript
export async function POST(request: NextRequest) {
  // 1) validar JWT + role admin + salon_id
  // 2) validar body com Zod
  // 3) validar categoria global ativa (se houver category_id)
  // 4) converter price decimal para centavos
  // 5) inserir serviço e mapear resposta
  // 6) mapear conflito de duplicidade para 409 duplicate_name
}
```
