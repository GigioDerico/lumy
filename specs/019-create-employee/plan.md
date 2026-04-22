# Implementation Plan: Criar Funcionário

**Branch**: `019-create-employee` | **Date**: 2026-04-22 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/019-create-employee/spec.md`

## Summary

Adicionar `POST /api/employees` ao arquivo `app/api/employees/route.ts` (criado na feature 018). Requer duas migrations: adicionar `public_id` à tabela `profiles` (para resolução de `user_id` na request) e criar unique index global em `employees.user_id`. UI com Dialog de criação em `features/employees/components/new-employee-dialog.tsx`, seguindo o Lumy Design System (Plum-600, Cream, Inter), hook `useCreateEmployee` e integração na lista de funcionários existente.

## Technical Context

**Language/Version**: TypeScript 5, Next.js 16.2.4 (App Router)  
**Primary Dependencies**: Supabase JS v2, React Query v5, Zod v3, react-hook-form, shadcn/ui  
**Storage**: PostgreSQL via Supabase — migrations 025 e 026 necessárias  
**Testing**: Testes manuais via quickstart.md  
**Target Platform**: Dashboard desktop  
**Project Type**: Web SaaS multi-tenant  
**Performance Goals**: Cadastro em < 1 segundo  
**Constraints**: Admin-only; `user_id` único globalmente; `email` único por salão  
**Scale/Scope**: 2 migrations, 1 handler POST, 1 hook, 1 dialog, atualização do index.ts

## Constitution Check

- [X] **Arquitetura**: Next.js App Router, TypeScript strict, shadcn + Tailwind, Supabase, React Query, Zod, react-hook-form ✓
- [X] **Multi-Tenancy**: `salon_id` extraído do admin autenticado; não aceito do cliente; employees filtrados por salão ✓
- [X] **Qualidade**: Sem `any` implícito; formulário usa react-hook-form + Zod resolver; datas em UTC ✓
- [X] **Segurança**: `createServiceRoleClient` apenas no servidor; chaves não expostas ✓
- [X] **Segmentação**: Handler em `app/api/employees/route.ts`; UI em `features/employees/`; exports via `index.ts` ✓

## Project Structure

### Documentation (this feature)

```text
specs/019-create-employee/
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
├── 025_add_public_id_to_profiles.sql     ← CRIAR
└── 026_employees_user_id_unique.sql      ← CRIAR

app/api/employees/route.ts                ← MODIFICAR: adicionar export async function POST()

features/employees/
├── types.ts                              ← MODIFICAR: adicionar CreateEmployeePayload, CreatedEmployee
├── index.ts                              ← MODIFICAR: exportar useCreateEmployee, NewEmployeeDialog
├── hooks/
│   └── use-create-employee.ts            ← CRIAR
└── components/
    ├── employees-list.tsx                ← MODIFICAR: adicionar botão "Novo Funcionário"
    └── new-employee-dialog.tsx           ← CRIAR
```

## Implementation Details

### Migration 025 — `supabase/migrations/025_add_public_id_to_profiles.sql`

```sql
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS public_id integer GENERATED ALWAYS AS IDENTITY;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_public_id_idx
  ON public.profiles (public_id);
```

### Migration 026 — `supabase/migrations/026_employees_user_id_unique.sql`

```sql
CREATE UNIQUE INDEX IF NOT EXISTS employees_user_id_unique_idx
  ON public.employees (user_id)
  WHERE deleted_at IS NULL;
```

### Handler POST — `app/api/employees/route.ts`

Adicionar após o handler GET (feature 018):

```typescript
const CreateEmployeeSchema = z.object({
  name:    z.string().min(3, "nome deve ter ao menos 3 caracteres").max(255).transform(s => s.trim()),
  email:   z.string().email("e-mail inválido").optional(),
  phone:   z.string().regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido").optional(),
  user_id: z.number().int().min(1).optional(),
});

export async function POST(request: NextRequest) {
  // 1. Auth
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // 2. Body
  const rawBody = await request.json().catch(() => null) as unknown;
  const parsed = CreateEmployeeSchema.safeParse(rawBody ?? {});
  if (!parsed.success) return NextResponse.json(
    { error: "validation_error", details: parsed.error.issues[0]?.message },
    { status: 400 }
  );

  const adminClient = createServiceRoleClient();

  // 3. Profile
  const { data: profile } = await adminClient
    .from("profiles").select("role, salon_id").eq("user_id", user.id).maybeSingle<ProfileRow>();
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (profile.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { name, email, phone, user_id: userPublicId } = parsed.data;

  // 4. Email duplicate check
  if (email) {
    const { data: existing } = await adminClient
      .from("employees").select("id").eq("salon_id", profile.salon_id).eq("email", email).is("deleted_at", null).maybeSingle();
    if (existing) return NextResponse.json({ error: "duplicate_email" }, { status: 409 });
  }

  // 5. user_id resolution + uniqueness check
  let resolvedUserId: string | null = null;
  if (userPublicId !== undefined) {
    const { data: profileRef } = await adminClient
      .from("profiles").select("user_id").eq("public_id", userPublicId).maybeSingle<{ user_id: string }>();
    if (!profileRef) return NextResponse.json({ error: "user_not_found" }, { status: 422 });

    const { data: existingEmployee } = await adminClient
      .from("employees").select("id").eq("user_id", profileRef.user_id).is("deleted_at", null).maybeSingle();
    if (existingEmployee) return NextResponse.json({ error: "duplicate_user" }, { status: 409 });

    resolvedUserId = profileRef.user_id;
  }

  // 6. INSERT
  try {
    const { data: newEmployee, error: insertError } = await adminClient
      .from("employees")
      .insert({ salon_id: profile.salon_id, name, email: email ?? null, phone: phone ?? null, user_id: resolvedUserId })
      .select("public_id, name, email, phone, created_at")
      .single<{ public_id: number; name: string; email: string | null; phone: string | null; created_at: string }>();

    if (insertError) throw insertError;

    return NextResponse.json({ id: newEmployee.public_id, name: newEmployee.name, email: newEmployee.email, phone: newEmployee.phone, created_at: newEmployee.created_at }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
```

### Hook — `features/employees/hooks/use-create-employee.ts`

Padrão de `use-create-customer.ts`:
- `useMutation` com `mutationFn` chamando `fetch("/api/employees", { method: "POST", body: JSON.stringify(payload) })`
- Trata 400/401/403/409/422 lançando erros nomeados
- `onSuccess` invalida `["employees"]`

### Dialog — `features/employees/components/new-employee-dialog.tsx`

Espelha `new-customer-dialog.tsx` com:
- Campos: Nome (obrigatório), E-mail, Telefone, ID do Usuário (integer, opcional)
- react-hook-form + Zod resolver
- Botão trigger: `<UserPlus />` + "Novo Funcionário" com `bg-primary` (Plum-600) Lumy Design System
- `setError("root")` para erros de servidor (duplicate_email, duplicate_user, user_not_found)
- Fechar dialog e resetar form no `onSuccess`

### Lumy Design System

- Botão "Novo Funcionário": `bg-primary text-primary-foreground` (Plum-600 / branco)
- Labels e inputs: padrão shadcn com `border-border` (Warm Border `#E7E1DC`)
- Mensagens de erro: `text-destructive` (Danger `#DC2626`)
- Fonte: Inter via `font-sans`

## Migrations

2 migrations sequenciais:
1. `025_add_public_id_to_profiles.sql` — bloqueante para resolver `user_id`
2. `026_employees_user_id_unique.sql` — bloqueante para garantir uniqueness

Aplicar via `supabase db push` antes de testar o handler.

## Complexity Tracking

Sem violações da constituição.
