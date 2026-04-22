# Data Model: Atualizar Serviço

**Branch**: `016-update-service` | **Date**: 2026-04-21

## Entidades Afetadas

### Service (`public.services`)

| Campo | Tipo | Nullable | Regra |
|------|------|----------|-------|
| `id` | uuid | não | Identificador interno, não exposto no endpoint |
| `public_id` | integer | não | Identificador público usado no path e na resposta |
| `salon_id` | uuid | não | Escopo multi-tenant obrigatório |
| `name` | text | não | Retornado na resposta, mas não alterável por esta função |
| `price` | integer | não | Armazenado em centavos; entrada/saída da API em decimal |
| `commission_rate` | numeric(5,2) | não | Faixa de 0 a 100 |
| `active` | boolean | não | Status ativo/inativo |
| `deleted_at` | timestamptz | sim | Serviços removidos logicamente não podem ser atualizados |
| `created_at` | timestamptz | não | Mantido inalterado |
| `updated_at` | timestamptz | não | **NOVO** via migration 020; atualizado por trigger |

### Migration necessária: `020_update_services_add_updated_at.sql`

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

## Regras de Integridade

- O serviço deve existir no salão do usuário autenticado e estar com `deleted_at IS NULL`.
- O path param `id` representa `public_id` e deve ser inteiro positivo.
- O payload deve conter pelo menos um entre `price`, `commission_rate` e `active`.
- `price`, quando informado, deve ser maior que zero.
- `commission_rate`, quando informada, deve estar entre 0 e 100.
- `active`, quando informado, deve ser booleano.
- Reativar (`active = true`) um serviço não pode violar a unicidade de nome de serviços ativos do mesmo salão.

## Modelos de Interface

### Request Body

```typescript
interface UpdateServicePayload {
  price?: number;            // decimal, > 0
  commission_rate?: number;  // 0..100
  active?: boolean;
}
```

### Response 200

```typescript
interface UpdatedService {
  id: number;                // public_id
  name: string;
  price: number;             // decimal
  commission_rate: number;
  active: boolean;
  updated_at: string;        // ISO 8601 UTC
}
```

### Path Params

```typescript
interface ServiceRouteParams {
  id: number; // public_id, validado como inteiro positivo
}
```

## Fluxo de Dados

```text
PUT /api/services/:id
  │
  ├─ Valida path param (public_id inteiro positivo)          → 400 se inválido
  ├─ Exige JWT válido                                        → 401 se ausente/inválido
  ├─ Busca perfil e valida role admin + salon_id             → 401/403
  ├─ Valida body parcial (price, commission_rate, active)    → 400 se inválido/vazio
  ├─ Busca serviço por public_id + salon_id + deleted_at     → 404 se não existe
  ├─ Converte price decimal -> integer (centavos), se houver
  ├─ UPDATE em services                                      → 409 se reativação conflitar
  │    └─ trigger atualiza updated_at
  └─ Retorna objeto atualizado com id público e price decimal
```
