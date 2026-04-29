# Quickstart: Criar Cliente

**Branch**: `008-create-customer` | **Date**: 2026-04-21

---

## Visão Geral

Adicionar `POST /api/customers` no Route Handler existente (`app/api/customers/route.ts`) + hook `useCreateCustomer` + formulário modal `NewCustomerDialog` integrado na página `/clientes`.

**Sem nova migration** — tabela `customers` já tem `email` e `preferences` (migrations 011).

---

## Route Handler — POST em `app/api/customers/route.ts`

```typescript
import { z } from "zod";
// ... imports existentes do GET handler

const CreateCustomerSchema = z.object({
  name:        z.string().min(3, "nome deve ter ao menos 3 caracteres").max(255).transform(s => s.trim()),
  email:       z.string().email("e-mail inválido").optional(),
  phone:       z.string().regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido").optional(),
  preferences: z.object({
    favorite_services: z.array(z.number()).optional(),
    notes:             z.string().optional().nullable(),
  }).optional().nullable(),
});

export async function POST(request: Request) {
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = CreateCustomerSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles").select("role, salon_id").eq("user_id", user.id).maybeSingle();
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!ALLOWED_ROLES.includes(profile.role)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { name, email, phone, preferences } = parsed.data;

  // Checar duplicata de email
  if (email) {
    const { data: existing } = await adminClient
      .from("customers").select("id").eq("salon_id", profile.salon_id).eq("email", email).maybeSingle();
    if (existing) return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
  }

  const { data: newCustomer, error: insertError } = await adminClient
    .from("customers")
    .insert({ salon_id: profile.salon_id, name, email: email ?? null, phone: phone ?? null, preferences: preferences ?? null })
    .select("id, name, email, phone, preferences, created_at")
    .single();

  if (insertError) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json(newCustomer, { status: 201 });
}
```

---

## Hook `use-create-customer.ts`

```typescript
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateCustomerPayload, CreatedCustomer } from "../types";

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCustomerPayload): Promise<CreatedCustomer> => {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 409) throw new Error("duplicate_email");
      if (res.status === 400) throw new Error("validation_error");
      if (!res.ok) throw new Error("create_error");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });
}
```

---

## Componente `NewCustomerDialog`

```tsx
// features/customers/components/new-customer-dialog.tsx
"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// Form usa o mesmo schema Zod (client-side)
// Após submit bem-sucedido: fecha modal, lista atualiza via invalidateQueries
```

---

## Integração na `CustomersList`

Adicionar botão "Novo cliente" no header do componente:

```tsx
<div className="flex flex-wrap items-center justify-between gap-4 ...">
  <div className="flex items-center gap-3">
    <h2>Clientes</h2>
    {/* badge count */}
  </div>
  <div className="flex items-center gap-3">
    <NewCustomerDialog />
    <Input placeholder="Buscar..." />
  </div>
</div>
```

---

## Validação Rápida

```bash
# Sem auth → 401
curl -s -X POST http://localhost:3001/api/customers \
  -H "Content-Type: application/json" \
  -d '{"name":"Carol"}' | jq .

# Name muito curto → 400
curl -s -X POST http://localhost:3001/api/customers \
  -H "Cookie: <session>" -H "Content-Type: application/json" \
  -d '{"name":"Ca"}' | jq .error

# Email inválido → 400
curl -s -X POST ... -d '{"name":"Carol","email":"invalido"}' | jq .error

# Criação bem-sucedida → 201
curl -s -X POST http://localhost:3001/api/customers \
  -H "Cookie: <session>" -H "Content-Type: application/json" \
  -d '{"name":"Carol Souza","email":"carol@email.com"}' | jq .id
```

---

## Estrutura de Arquivos

```text
app/api/customers/route.ts              ← Adicionar export POST (sem criar arquivo novo)

features/customers/
├── types.ts                            ← Adicionar CreatedCustomer, CreateCustomerPayload
├── hooks/
│   └── use-create-customer.ts          ← Novo
└── components/
    ├── customers-list.tsx              ← Adicionar <NewCustomerDialog /> no header
    └── new-customer-dialog.tsx         ← Novo
```
