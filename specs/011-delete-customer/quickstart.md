# Quickstart: Deletar Cliente

**Branch**: `011-delete-customer` | **Date**: 2026-04-21

## Cenários de Integração

### Cenário 1 — Exclusão bem-sucedida

```bash
curl -X DELETE http://localhost:3000/api/customers/550e8400-e29b-41d4-a716-446655440000 \
  -H "Cookie: sb-<project>-auth-token=<JWT-admin>"
# → 200 { "message": "Cliente deletado com sucesso" }
# Cliente não aparece mais em GET /api/customers
```

### Cenário 2 — Receptionist tenta deletar

```bash
curl -X DELETE http://localhost:3000/api/customers/<uuid> \
  -H "Cookie: sb-<project>-auth-token=<JWT-receptionist>"
# → 403 { "error": "forbidden" }
```

### Cenário 3 — Cliente de outro salão

```bash
curl -X DELETE http://localhost:3000/api/customers/<uuid-outro-salao>
# → 404 { "error": "not_found" }
```

### Cenário 4 — Cliente já deletado

```bash
curl -X DELETE http://localhost:3000/api/customers/<uuid-ja-deletado>
# → 404 { "error": "not_found" }
```

### Cenário 5 — ID inválido

```bash
curl -X DELETE http://localhost:3000/api/customers/nao-e-uuid
# → 400 { "error": "validation_error" }
```

## Referência de Implementação

### Handler DELETE: `app/api/customers/[id]/route.ts`

```typescript
// ADMIN_ONLY — receptionist não pode deletar
const DELETE_ROLES = ["admin"] as const;

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { count, error: deleteError } = await adminClient
    .from("customers")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", parsedParams.data.id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .select("id", { count: "exact", head: true });

  if (deleteError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!count || count === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Cliente deletado com sucesso" });
}
```

### Hook: `features/customers/hooks/use-delete-customer.ts`

```typescript
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
      if (res.status === 404) throw new Error("not_found");
      if (res.status === 403) throw new Error("forbidden");
      if (!res.ok) throw new Error("delete_error");
      return res.json() as Promise<{ message: string }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });
}
```

### AlertDialog: `components/ui/alert-dialog.tsx`

```typescript
"use client";

import {
  AlertDialog as AlertDialogPrimitive,
} from "radix-ui";
import { cn } from "@/lib/utils";

// Exports: AlertDialog, AlertDialogTrigger, AlertDialogContent,
//          AlertDialogHeader, AlertDialogFooter, AlertDialogTitle,
//          AlertDialogDescription, AlertDialogAction, AlertDialogCancel
```

### Botão de exclusão em `customer-detail.tsx`

```typescript
// Importar useDeleteCustomer, AlertDialog, useRouter
// Visível apenas se profile.role === "admin"
// Após onSuccess: router.push("/clientes")
```
