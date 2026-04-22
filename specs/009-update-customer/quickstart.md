# Quickstart: Atualizar Cliente

**Branch**: `009-update-customer` | **Date**: 2026-04-21

## Cenários de Integração

### Cenário 1 — Atualização completa com sucesso

```bash
curl -X PUT http://localhost:3000/api/customers/550e8400-e29b-41d4-a716-446655440000 \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-<project>-auth-token=<JWT>" \
  -d '{
    "name": "Carol Silva",
    "email": "carol.silva@email.com",
    "phone": "(11) 98888-7778",
    "preferences": { "notes": "Alergia a parabenos" }
  }'
# → 200 { id, name, email, phone, preferences, updated_at }
```

### Cenário 2 — Limpar e-mail e preferências

```bash
curl -X PUT http://localhost:3000/api/customers/<uuid> \
  -d '{ "name": "Carol Silva", "email": null, "phone": null, "preferences": null }'
# → 200 { id, name, email: null, phone: null, preferences: null, updated_at }
```

### Cenário 3 — E-mail duplicado

```bash
curl -X PUT http://localhost:3000/api/customers/<uuid> \
  -d '{ "name": "Carol", "email": "outro@cliente.com", "phone": null, "preferences": null }'
# → 409 { error: "duplicate_email" }
```

### Cenário 4 — Atualizar e-mail para o mesmo valor (sem conflito)

```bash
# cliente já tem email = "carol@email.com"
curl -X PUT http://localhost:3000/api/customers/<uuid> \
  -d '{ "name": "Carol Silva", "email": "carol@email.com", "phone": null, "preferences": null }'
# → 200 (não conflita consigo mesmo)
```

### Cenário 5 — ID inválido

```bash
curl -X PUT http://localhost:3000/api/customers/nao-e-uuid \
  -d '{ "name": "Carol", "email": null, "phone": null, "preferences": null }'
# → 400 { error: "validation_error" }
```

### Cenário 6 — Cliente de outro salão (multi-tenant)

```bash
curl -X PUT http://localhost:3000/api/customers/<uuid-outro-salao> \
  -d '{ "name": "Carol", "email": null, "phone": null, "preferences": null }'
# → 404 { error: "not_found" }
```

## Referência de Implementação

### Route Handler: `app/api/customers/[id]/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";

const ALLOWED_ROLES = ["admin", "receptionist"];
const PHONE_REGEX = /^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/;

const ParamsSchema = z.object({ id: z.string().uuid() });

const UpdateCustomerSchema = z.object({
  name: z.string().min(3).max(255).transform(s => s.trim()),
  email: z.string().email().nullable(),
  phone: z.string().regex(PHONE_REGEX).nullable(),
  preferences: z.object({
    favorite_services: z.array(z.number()).optional(),
    notes: z.string().nullable().optional(),
  }).nullable(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Validar id
  const rawParams = await params;
  const parsedParams = ParamsSchema.safeParse(rawParams);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const customerId = parsedParams.data.id;

  // 2. Auth
  const authClient = await createServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("salon_id, role")
    .eq("id", user.id)
    .single();

  if (!profile || !ALLOWED_ROLES.includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // 3. Validar body
  const body = await request.json();
  const parsed = UpdateCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }
  const { name, email, phone, preferences } = parsed.data;

  // 4. Verificar existência + multi-tenant
  const { data: existing } = await adminClient
    .from("customers")
    .select("id")
    .eq("id", customerId)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // 5. Checar email duplicado (excluindo o próprio cliente)
  if (email !== null) {
    const { data: duplicate } = await adminClient
      .from("customers")
      .select("id")
      .eq("salon_id", profile.salon_id)
      .eq("email", email)
      .neq("id", customerId)
      .maybeSingle();

    if (duplicate) {
      return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
    }
  }

  // 6. UPDATE
  const { data: updated, error } = await adminClient
    .from("customers")
    .update({ name, email, phone, preferences })
    .eq("id", customerId)
    .eq("salon_id", profile.salon_id)
    .select("id, name, email, phone, preferences, updated_at")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: "update_error" }, { status: 500 });
  }

  return NextResponse.json(updated);
}
```

### Hook: `features/customers/hooks/use-update-customer.ts`

```typescript
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UpdatedCustomer, UpdateCustomerPayload } from "../types";

export function useUpdateCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: UpdateCustomerPayload }) => {
      const res = await fetch(`/api/customers/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 409) throw new Error("duplicate_email");
      if (res.status === 404) throw new Error("not_found");
      if (res.status === 400) throw new Error("validation_error");
      if (!res.ok) throw new Error("update_error");
      return res.json() as Promise<UpdatedCustomer>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });
}
```

### Tipos adicionais: `features/customers/types.ts`

```typescript
export interface UpdatedCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  preferences: CustomerPreferences | null;
  updated_at: string;
}

export interface UpdateCustomerPayload {
  name: string;
  email: string | null;
  phone: string | null;
  preferences: CustomerPreferences | null;
}
```
