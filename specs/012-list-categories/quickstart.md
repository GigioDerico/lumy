# Quickstart: Listar Categorias

**Branch**: `012-list-categories` | **Date**: 2026-04-21

## Cenários de Integração

### Cenário 1 — Listagem sem autenticação

```bash
curl http://localhost:3000/api/categories
# → 200 { "categories": [{ "id": 1, "name": "Cabelo", "service_count": 5, ... }] }
```

### Cenário 2 — Nenhuma categoria cadastrada

```bash
curl http://localhost:3000/api/categories
# → 200 { "categories": [] }
```

### Cenário 3 — Categoria sem serviços ativos

```bash
# Categoria "Estética" existe mas todos os serviços estão deletados
curl http://localhost:3000/api/categories
# → 200 { "categories": [{ "id": 3, "name": "Estética", "service_count": 0, ... }] }
```

### Cenário 4 — Erro interno

```bash
# Banco indisponível ou erro de query
curl http://localhost:3000/api/categories
# → 500 { "error": "internal_error" }
```

## Referência de Implementação

### Migration: `supabase/migrations/015_create_categories.sql`

```sql
CREATE TABLE IF NOT EXISTS public.categories (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        text NOT NULL UNIQUE,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS categories_name_idx
  ON public.categories (name)
  WHERE deleted_at IS NULL;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "categories_select_all"
  ON public.categories
  FOR SELECT
  USING (true);

-- Adicionar category_id em services
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS category_id integer
  REFERENCES public.categories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS services_category_idx
  ON public.services (category_id)
  WHERE deleted_at IS NULL;
```

### Route Handler: `app/api/categories/route.ts`

```typescript
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { CategoriesResponse } from "@/features/services/types";

export async function GET() {
  const adminClient = createServiceRoleClient();

  const { data, error } = await adminClient
    .from("categories")
    .select("id, name, created_at, services!left(id)")
    .is("deleted_at", null)
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  // Alternativamente, usar RPC para a query com COUNT
  // const { data, error } = await adminClient.rpc("get_categories");
}
```

> **Nota**: A query com `COUNT` via LEFT JOIN não é trivialmente expressível com o query builder do Supabase. A opção recomendada é uma RPC (função PL/pgSQL) para executar o SELECT com GROUP BY diretamente.

### RPC alternativa: `get_categories`

```sql
CREATE OR REPLACE FUNCTION get_categories()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'service_count', COUNT(s.id),
      'created_at', c.created_at
    ) ORDER BY c.name ASC
  )
  INTO result
  FROM public.categories c
  LEFT JOIN public.services s
    ON s.category_id = c.id
    AND s.deleted_at IS NULL
  WHERE c.deleted_at IS NULL
  GROUP BY c.id, c.name, c.created_at;

  RETURN COALESCE(result, '[]'::jsonb);
END;
$$;
```

### Hook: `features/services/hooks/use-categories.ts`

```typescript
import { useQuery } from "@tanstack/react-query";
import type { CategoriesResponse } from "../types";

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch("/api/categories");
      if (!res.ok) throw new Error("fetch_error");
      return res.json() as Promise<CategoriesResponse>;
    },
    staleTime: 5 * 60 * 1000, // categorias mudam raramente — 5min cache
  });
}
```

### Tipos: `features/services/types.ts`

```typescript
export interface Category {
  id: number;
  name: string;
  service_count: number;
  created_at: string;
}

export interface CategoriesResponse {
  categories: Category[];
}
```
