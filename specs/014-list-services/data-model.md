# Data Model: Listar Serviços

**Branch**: `014-list-services` | **Date**: 2026-04-21

## Entidades Principais

### Service (`public.services`)

| Campo | Tipo | Nullable | Regra |
|------|------|----------|-------|
| `id` | uuid | não | Identificador interno do serviço |
| `public_id` | integer | não | Identificador público numérico da API (`id`) |
| `salon_id` | uuid | não | Isolamento multi-tenant |
| `name` | text | não | Nome do serviço |
| `description` | text | sim | Descrição exibida em catálogo |
| `price` | integer | não | Valor monetário em centavos |
| `duration_minutes` | integer | não | Duração do serviço em minutos |
| `commission_rate` | numeric(5,2) | não | Percentual de comissão (0-100) |
| `category_id` | integer | sim | FK para `categories.id` |
| `active` | boolean | não | Define se o serviço está disponível |
| `deleted_at` | timestamptz | sim | Exclusão lógica |
| `created_at` | timestamptz | não | Data de criação |

### Category (`public.categories`)

| Campo | Tipo | Nullable | Regra |
|------|------|----------|-------|
| `id` | integer | não | Identificador da categoria |
| `name` | text | não | Nome da categoria |
| `deleted_at` | timestamptz | sim | Exclusão lógica |
| `created_at` | timestamptz | não | Data de criação |

## Tipos de Interface da API

### Query Params

```typescript
interface ServicesFilters {
  category_id?: number;
  page?: number;   // default 1
  limit?: number;  // default 20, max 100
  search?: string;
}
```

### Item de Retorno

```typescript
interface ServiceItem {
  id: number;
  name: string;
  description: string | null;
  price: number; // em reais na resposta
  duration_minutes: number;
  commission_rate: number;
  category: {
    id: number;
    name: string;
  } | null;
  active: boolean;
  created_at: string;
}
```

### Resposta Paginada

```typescript
interface ServicesResponse {
  page: number;
  limit: number;
  total: number;
  pages: number;
  services: ServiceItem[];
}
```

## Fluxo de Dados

```text
GET /api/services?page=&limit=&category_id=&search=
  │
  ├─ Exige JWT válido (401 quando ausente/inválido)
  ├─ Busca profile do usuário e obtém `salon_id`
  ├─ Zod valida query params (defaults + limites)
  ├─ Calcula offset = (page - 1) * limit
  ├─ RPC get_services_list(p_salon_id, p_category_id, p_search, p_limit, p_offset)
  │    ├─ filtra s.salon_id = p_salon_id
  │    ├─ filtra s.deleted_at IS NULL
  │    ├─ filtra s.active = true
  │    ├─ filtra category quando informado
  │    ├─ busca por name/description com ILIKE
  │    ├─ ordena por created_at DESC
  │    └─ retorna services + total_count
  └─ monta resposta paginada (page, limit, total, pages, services)
```
