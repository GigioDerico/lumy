# Quickstart: Criar Categoria

**Branch**: `013-create-category` | **Date**: 2026-04-21

## Cenários de Integração

### Cenário 1 — Criação bem-sucedida

```bash
curl -X POST http://localhost:3000/api/categories \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Cabelo" }'
# → 201 { "id": 4, "name": "Cabelo", "created_at": "2026-04-21T10:30:00Z" }
# Categoria aparece em GET /api/categories
```

### Cenário 2 — Nome duplicado (case-insensitive)

```bash
curl -X POST http://localhost:3000/api/categories \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{ "name": "CABELO" }'
# → 409 { "error": "duplicate_name" }
```

### Cenário 3 — Receptionist tenta criar

```bash
curl -X POST http://localhost:3000/api/categories \
  -H "Cookie: sb-<project>-auth-token=<JWT-receptionist>" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Estética" }'
# → 403 { "error": "forbidden" }
```

### Cenário 4 — Nome inválido (vazio)

```bash
curl -X POST http://localhost:3000/api/categories \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>" \
  -H "Content-Type: application/json" \
  -d '{ "name": "   " }'
# → 400 { "error": "validation_error", "details": "nome obrigatório" }
```

### Cenário 5 — Sem autenticação

```bash
curl -X POST http://localhost:3000/api/categories \
  -H "Content-Type: application/json" \
  -d '{ "name": "Cabelo" }'
# → 401 { "error": "unauthorized" }
```

## Referência de Implementação

### Migration: `supabase/migrations/016_categories_name_ci_unique.sql`

```sql
-- Remover UNIQUE constraint case-sensitive criada na migration 015
ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_name_key;

-- Adicionar índice único funcional case-insensitive
CREATE UNIQUE INDEX IF NOT EXISTS categories_name_lower_idx
  ON public.categories (LOWER(name))
  WHERE deleted_at IS NULL;
```

### Handler POST: `app/api/categories/route.ts` (adicionar ao arquivo existente)

```typescript
import { z } from "zod";
// ... imports existentes

const CreateCategorySchema = z.object({
  name: z.string().trim().min(1, "nome obrigatório").max(100, "nome muito longo"),
});

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const rawBody = await request.json().catch(() => null) as unknown;
  const parsed = CreateCategorySchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { data: category, error: insertError } = await adminClient
    .from("categories")
    .insert({ name: parsed.data.name })
    .select("id, name, created_at")
    .maybeSingle<CreatedCategory>();

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
    }
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  return NextResponse.json(category, { status: 201 });
}
```

### Hook: `features/services/hooks/use-create-category.ts`

```typescript
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateCategoryPayload, CreatedCategory } from "../types";

export function useCreateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateCategoryPayload) => {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 409) throw new Error("duplicate_name");
      if (res.status === 403) throw new Error("forbidden");
      if (res.status === 400) throw new Error("validation_error");
      if (!res.ok) throw new Error("create_error");
      return res.json() as Promise<CreatedCategory>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
```
