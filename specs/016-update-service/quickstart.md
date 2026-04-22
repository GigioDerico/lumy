# Quickstart: Atualizar Serviço

**Branch**: `016-update-service` | **Date**: 2026-04-21

## Cenários de Integração

### Cenário 1 — Atualização bem-sucedida

```bash
curl -X PUT http://localhost:3000/api/services/1 \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{
    "price": 160.00,
    "commission_rate": 32.00,
    "active": true
  }'
# → 200 com id, name, price, commission_rate, active e updated_at
```

### Cenário 2 — Atualização parcial apenas de status

```bash
curl -X PUT http://localhost:3000/api/services/1 \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{ "active": false }'
# → 200 com active=false e updated_at atualizado
```

### Cenário 3 — Sem autenticação

```bash
curl -X PUT http://localhost:3000/api/services/1 \
  -H "Content-Type: application/json" \
  -d '{ "price": 160 }'
# → 401 { "error": "unauthorized" }
```

### Cenário 4 — Usuário não admin

```bash
curl -X PUT http://localhost:3000/api/services/1 \
  -H "Cookie: sb-<project>-auth-token=<JWT-receptionist>" \
  -H "Content-Type: application/json" \
  -d '{ "price": 160 }'
# → 403 { "error": "forbidden" }
```

### Cenário 5 — ID inválido

```bash
curl -X PUT http://localhost:3000/api/services/abc \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{ "price": 160 }'
# → 400 { "error": "validation_error" }
```

### Cenário 6 — Body vazio

```bash
curl -X PUT http://localhost:3000/api/services/1 \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{}'
# → 400 { "error": "validation_error" }
```

### Cenário 7 — Serviço inexistente ou de outro salão

```bash
curl -X PUT http://localhost:3000/api/services/99999 \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{ "price": 160 }'
# → 404 { "error": "not_found" }
```

### Cenário 8 — Reativação com conflito de nome

```bash
curl -X PUT http://localhost:3000/api/services/12 \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{ "active": true }'
# → 409 { "error": "duplicate_name" }
```

## Referência de Implementação

### Migration: `supabase/migrations/020_update_services_add_updated_at.sql`

```sql
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT timezone('utc', now());

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_services_updated_at ON public.services;

CREATE TRIGGER set_services_updated_at
BEFORE UPDATE ON public.services
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();
```

### Route Handler: `app/api/services/[id]/route.ts`

```typescript
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1) validar public_id inteiro do path
  // 2) validar JWT + perfil admin + salon_id
  // 3) validar body parcial com pelo menos um campo
  // 4) buscar serviço por public_id + salon_id + deleted_at IS NULL
  // 5) converter price decimal para centavos, se informado
  // 6) executar update e mapear conflito 23505 para duplicate_name
  // 7) retornar resposta normalizada com updated_at
}
```
