# Quickstart: Listar Serviços

**Branch**: `014-list-services` | **Date**: 2026-04-21

## Cenários de Validação

### Cenário 1 — Sem autenticação

```bash
curl -X GET "http://localhost:3000/api/services"
# Esperado: 401 { "error": "unauthorized" }
```

### Cenário 2 — Listagem padrão autenticada

```bash
curl -X GET "http://localhost:3000/api/services" \
  -H "Cookie: sb-<project>-auth-token=<JWT-user>"
# Esperado: 200 com page=1, limit=20, apenas serviços ativos e do salão do usuário
```

### Cenário 3 — Filtro por categoria

```bash
curl -X GET "http://localhost:3000/api/services?category_id=2" \
  -H "Cookie: sb-<project>-auth-token=<JWT-user>"
# Esperado: 200 com apenas serviços da categoria 2 dentro do salão do usuário
```

### Cenário 4 — Busca textual

```bash
curl -X GET "http://localhost:3000/api/services?search=gel" \
  -H "Cookie: sb-<project>-auth-token=<JWT-user>"
# Esperado: 200 com serviços cujo nome/descrição contenham "gel"
```

### Cenário 5 — Paginação customizada

```bash
curl -X GET "http://localhost:3000/api/services?page=2&limit=10" \
  -H "Cookie: sb-<project>-auth-token=<JWT-user>"
# Esperado: 200 com segunda página e metadados coerentes
```

### Cenário 6 — `limit` acima do permitido

```bash
curl -X GET "http://localhost:3000/api/services?limit=101" \
  -H "Cookie: sb-<project>-auth-token=<JWT-user>"
# Esperado: 400 { "error": "validation_error" }
```

## Referência Técnica

### Migration (campos de catálogo em services)

```sql
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS commission_rate numeric(5,2),
  ADD COLUMN IF NOT EXISTS active boolean,
  ADD COLUMN IF NOT EXISTS public_id integer;

-- backfill + defaults + constraints
UPDATE public.services SET commission_rate = 0 WHERE commission_rate IS NULL;
UPDATE public.services SET active = true WHERE active IS NULL;
```

### RPC de listagem paginada (resumo)

```sql
-- assinatura final
get_services_list(
  p_salon_id uuid,
  p_category_id integer,
  p_search text,
  p_limit integer,
  p_offset integer
)
```

A função deve retornar `jsonb` com:
- `services`: lista de serviços com join opcional em categorias
- `total_count`: total de registros compatíveis com o filtro

### Route Handler (resumo)

```typescript
export async function GET(request: NextRequest) {
  // 1) validar JWT e resolver salon_id do usuário
  // 2) validar query params com Zod (inclui limit <= 100)
  // 3) calcular offset
  // 4) chamar RPC get_services_list
  // 5) montar resposta paginada
}
```
