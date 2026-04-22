# Implementation Plan: Atualizar Funcionário

**Branch**: `020-update-employee` | **Date**: 2026-04-22 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/020-update-employee/spec.md`

## Summary

Criar `app/api/employees/[id]/route.ts` com handler `PUT` que atualiza parcialmente um funcionário usando `COALESCE` para preservar campos não informados. Requer uma migration para adicionar `updated_at timestamptz` à tabela `employees`. UI com Dialog de edição em `features/employees/components/edit-employee-dialog.tsx`, seguindo o Lumy Design System (Plum-600, Cream, Inter), hook `useUpdateEmployee` e integração na lista de funcionários existente.

## Technical Context

**Language/Version**: TypeScript 5, Next.js 16.2.4 (App Router)  
**Primary Dependencies**: Supabase JS v2, React Query v5, Zod v3, react-hook-form, shadcn/ui  
**Storage**: PostgreSQL via Supabase — migration 027 necessária  
**Testing**: Testes manuais via quickstart.md  
**Target Platform**: Dashboard desktop  
**Project Type**: Web SaaS multi-tenant  
**Performance Goals**: Atualização em < 1 segundo  
**Constraints**: Admin-only; ao menos 1 campo obrigatório no body; `email` único por salão exceto o próprio funcionário  
**Scale/Scope**: 1 migration, 1 handler PUT (novo arquivo), 1 hook, 1 dialog, atualização do index.ts

## Constitution Check

- [X] **Arquitetura**: Next.js App Router, TypeScript strict, shadcn + Tailwind, Supabase, React Query, Zod, react-hook-form ✓
- [X] **Multi-Tenancy**: `salon_id` extraído do admin autenticado; WHERE inclui `salon_id` e `deleted_at IS NULL` ✓
- [X] **Qualidade**: Sem `any` implícito; formulário usa react-hook-form + Zod resolver; `updated_at` em UTC via trigger ✓
- [X] **Segurança**: `createServiceRoleClient` apenas no servidor; chaves não expostas ✓
- [X] **Segmentação**: Handler em `app/api/employees/[id]/route.ts`; UI em `features/employees/`; exports via `index.ts` ✓

## Project Structure

### Documentation (this feature)

```text
specs/020-update-employee/
├── plan.md           ← este arquivo
├── research.md       ← decisões técnicas (Phase 0)
├── data-model.md     ← modelo de dados (Phase 1)
├── quickstart.md     ← cenários de integração (Phase 1)
├── contracts/
│   └── api.md        ← contrato REST (Phase 1)
└── tasks.md          ← gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
└── 027_employees_add_updated_at.sql      ← CRIAR

app/api/employees/[id]/route.ts           ← CRIAR: export async function PUT()

features/employees/
├── types.ts                              ← MODIFICAR: adicionar UpdateEmployeePayload, UpdatedEmployee
├── index.ts                              ← MODIFICAR: exportar useUpdateEmployee, EditEmployeeDialog
├── hooks/
│   └── use-update-employee.ts            ← CRIAR
└── components/
    ├── employees-list.tsx                ← MODIFICAR: adicionar botão de edição por linha
    └── edit-employee-dialog.tsx          ← CRIAR
```

## Implementation Details

### Migration 027 — `supabase/migrations/027_employees_add_updated_at.sql`

```sql
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.employees
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
```

> O trigger `set_updated_at()` já existe (criado em migration 001 para `profiles`).

### Handler PUT — `app/api/employees/[id]/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const ParamsSchema = z.object({
  id: z.coerce.number().int().min(1),
});

const UpdateEmployeeSchema = z
  .object({
    name:  z.string().min(3, "nome deve ter ao menos 3 caracteres").max(255).transform(s => s.trim()).optional(),
    email: z.string().email("e-mail inválido").optional(),
    phone: z.string().regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido").optional(),
  })
  .refine(
    d => d.name !== undefined || d.email !== undefined || d.phone !== undefined,
    { message: "informe ao menos um campo para atualizar" }
  );

type ProfileRow = { role: string; salon_id: string };

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Validar :id
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error", details: "id inválido" }, { status: 400 });
  }
  const employeeId = parsedParams.data.id;

  // 2. Auth
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 3. Profile
  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (profile.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

  // 4. Validar body
  const rawBody = await request.json().catch(() => null) as unknown;
  const parsed = UpdateEmployeeSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }
  const { name, email, phone } = parsed.data;

  // 5. Email duplicate check (excluindo o próprio)
  if (email) {
    const { data: existing } = await adminClient
      .from("employees")
      .select("id")
      .eq("salon_id", profile.salon_id)
      .eq("email", email)
      .is("deleted_at", null)
      .neq("public_id", employeeId)
      .maybeSingle();
    if (existing) return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
  }

  // 6. UPDATE
  try {
    const { data: updated } = await adminClient
      .from("employees")
      .update({
        ...(name  !== undefined && { name }),
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone }),
      })
      .eq("public_id", employeeId)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .select("public_id, name, email, phone, updated_at")
      .returns<{ public_id: number; name: string; email: string | null; phone: string | null; updated_at: string }[]>();

    if (!updated || updated.length === 0) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const emp = updated[0];
    return NextResponse.json({
      id: emp.public_id,
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      updated_at: emp.updated_at,
    });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
```

> **Nota sobre COALESCE**: O Supabase `.update()` ignora campos `undefined` no objeto passado, por isso o spread condicional `...(name !== undefined && { name })` é equivalente ao `COALESCE` do SQL — somente os campos explicitamente informados são enviados no UPDATE.

### Hook — `features/employees/hooks/use-update-employee.ts`

Padrão de `use-update-customer.ts`:

```typescript
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UpdateEmployeePayload, UpdatedEmployee } from "../types";

export function useUpdateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: UpdateEmployeePayload }) => {
      const res = await fetch(`/api/employees/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(body.error ?? "internal_error");
      }
      return res.json() as Promise<UpdatedEmployee>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
  });
}
```

### Tipos — `features/employees/types.ts`

Adicionar:

```typescript
export interface UpdateEmployeePayload {
  name?:  string;
  email?: string;
  phone?: string;
}

export interface UpdatedEmployee {
  id:         number;
  name:       string;
  email:      string | null;
  phone:      string | null;
  updated_at: string;
}
```

### Dialog — `features/employees/components/edit-employee-dialog.tsx`

Espelha `edit-customer-dialog.tsx` com:
- Campos editáveis: Nome, E-mail, Telefone (sem `user_id` — imutável após cadastro)
- react-hook-form + Zod resolver com `UpdateEmployeeSchema` (mesmo schema do handler, sem `.refine()` de ao-menos-um no formulário — submissão só envia campos alterados)
- Trigger: ícone `<Pencil />` por linha na tabela, com tooltip "Editar"
- `defaultValues` pré-preenchidos com dados atuais do funcionário
- `setError("root")` para erros de servidor (`duplicate_email`)
- Fechar dialog e resetar form no `onSuccess`

### Lumy Design System

- Botão "Salvar": `bg-primary text-primary-foreground` (Plum-600 / branco)
- Ícone de edição: `text-muted-foreground hover:text-foreground` (Slate `#667085`)
- Labels e inputs: padrão shadcn com `border-border` (Warm Border `#E7E1DC`)
- Mensagens de erro: `text-destructive` (Danger `#DC2626`)
- Fonte: Inter via `font-sans`

## Migrations

1 migration necessária:
- `027_employees_add_updated_at.sql` — adiciona `updated_at` + trigger `set_updated_at` à tabela `employees`

Aplicar via `supabase db push` antes de testar o handler.

## Complexity Tracking

Sem violações da constituição.
