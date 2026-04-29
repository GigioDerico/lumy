# Data Model: Criar Serviço

**Branch**: `015-create-service` | **Date**: 2026-04-21

## Entidades Principais

### Service (`public.services`)

| Campo | Tipo | Nullable | Regra |
|------|------|----------|-------|
| `id` | uuid | não | Identificador interno |
| `public_id` | integer | não | Identificador público retornado na API (`id`) |
| `salon_id` | uuid | não | Escopo multi-tenant do serviço |
| `name` | text | não | Nome do serviço (1–255 chars úteis) |
| `description` | text | sim | Descrição opcional |
| `price` | integer | não | Valor em centavos (entrada decimal convertida) |
| `duration_minutes` | integer | não | Duração em minutos (>0) |
| `commission_rate` | numeric(5,2) | não | Percentual de comissão (0–100) |
| `category_id` | integer | sim | FK opcional para `categories.id` |
| `active` | boolean | não | Status ativo/inativo (default true quando ausente) |
| `deleted_at` | timestamptz | sim | Exclusão lógica |
| `created_at` | timestamptz | não | Timestamp de criação |

### Category (`public.categories`)

| Campo | Tipo | Nullable | Regra |
|------|------|----------|-------|
| `id` | integer | não | Identificador da categoria |
| `name` | text | não | Nome da categoria |
| `deleted_at` | timestamptz | sim | Categoria removida logicamente não pode ser vinculada |

## Regras de Integridade

- Unicidade de nome de serviço por salão para registros ativos e não removidos (case-insensitive).
- `price` deve ser maior que zero e ter no máximo 2 casas decimais na entrada da API.
- `duration_minutes` deve ser inteiro positivo.
- `commission_rate` deve estar entre 0 e 100.
- `category_id`, quando informado, deve apontar para categoria global ativa (`deleted_at IS NULL`).

## Modelos de Interface

### Request Body

```typescript
interface CreateServicePayload {
  name: string;
  description?: string | null;
  price: number;            // decimal, > 0, max 2 casas
  duration_minutes: number; // inteiro > 0
  commission_rate: number;  // 0..100
  category_id?: number;
  active?: boolean;         // default true
}
```

### Response 201

```typescript
interface CreatedService {
  id: number;               // public_id
  name: string;
  description: string | null;
  price: number;            // decimal
  duration_minutes: number;
  commission_rate: number;
  category_id: number | null;
  active: boolean;
  created_at: string;
}
```

## Fluxo de Dados

```text
POST /api/services
  │
  ├─ Exige JWT válido
  ├─ Busca perfil do usuário e valida role admin + salon_id
  ├─ Valida payload (name, price, duration_minutes, commission_rate, category_id, active)
  ├─ Valida existência de category global ativa (se category_id informado)
  ├─ Converte price decimal -> integer (centavos)
  ├─ INSERT em services com salon_id do admin
  │    └─ conflito de unicidade (nome por salão ativo/não removido) -> 409
  └─ Retorna serviço criado com id público inteiro e price decimal
```
