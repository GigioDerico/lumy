# Implementation Plan: Deletar Serviço

**Branch**: `017-delete-service` | **Date**: 2026-04-22 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/017-delete-service/spec.md`

## Summary

Adicionar handler `DELETE` ao route handler existente `app/api/services/[id]/route.ts` para executar soft delete via `deleted_at = NOW()` filtrado por `public_id + salon_id`, restrito a admins. Criar hook `useDeleteService` em `features/services/hooks/` e exportá-lo via `features/services/index.ts`. Nenhuma migration necessária — `deleted_at` já existe na tabela `services`.

## Technical Context

**Language/Version**: TypeScript 5, Next.js 16.2.4 (App Router)  
**Primary Dependencies**: Supabase JS v2, React Query v5, Zod v3, Next.js Route Handlers  
**Storage**: PostgreSQL via Supabase (coluna `deleted_at` já existe em `services`)  
**Testing**: Testes manuais via quickstart.md  
**Target Platform**: Servidor Next.js (Node.js)  
**Project Type**: Web service (SaaS multi-tenant)  
**Performance Goals**: < 1 segundo por operação  
**Constraints**: Isolamento por `salon_id`; apenas admins com `is_active = true`  
**Scale/Scope**: Feature pontual — 2 arquivos modificados, 1 criado

## Constitution Check

- [X] **Arquitetura**: Stack usa Next.js App Router, TypeScript strict, Tailwind + shadcn, Supabase, React Query e Zod ✓
- [X] **Multi-Tenancy**: Filtro obrigatório por `salon_id` no UPDATE; RLS habilitado na tabela `services` ✓
- [X] **Qualidade**: Sem `any` implícito; Zod valida path param; dinheiro não envolvido; datas em UTC via `NOW()` ✓
- [X] **Segurança**: `createServiceRoleClient` apenas no servidor; `createServerClient` para auth ✓
- [X] **Segmentação**: Hook em `features/services/hooks/`; exportado via `features/services/index.ts` ✓

## Project Structure

### Documentation (this feature)

```text
specs/017-delete-service/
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
app/api/services/[id]/route.ts        ← MODIFICAR: adicionar export async function DELETE()
features/services/hooks/
├── use-categories.ts                 (existente)
├── use-create-category.ts            (existente)
├── use-create-service.ts             (existente)
├── use-services.ts                   (existente)
└── use-delete-service.ts             ← CRIAR
features/services/index.ts            ← MODIFICAR: exportar useDeleteService
```

## Implementation Details

### 1. Route Handler — `app/api/services/[id]/route.ts`

Adicionar após o handler `PUT` existente:

```typescript
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Validar path param
  const parsedParams = ParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsedParams.error.issues[0]?.message },
      { status: 400 }
    );
  }

  // 2. Verificar sessão
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const serviceId = parsedParams.data.id;
  const adminClient = createServiceRoleClient();

  // 3. Verificar perfil
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("salon_id, is_active, role")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // 4. Soft delete (UPDATE atômico)
  const { data: deleted, error: deleteError } = await adminClient
    .from("services")
    .update({ deleted_at: new Date().toISOString() })
    .eq("public_id", serviceId)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .select("id");

  if (deleteError) {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }

  if (!deleted || deleted.length === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Serviço deletado com sucesso" }, { status: 200 });
}
```

**Notas**:
- `ParamsSchema` e `ProfileRow` já estão declarados no arquivo — reutilizar.
- Nenhum `try/catch` extra necessário — `deleteError` cobre falhas do banco.

### 2. Hook — `features/services/hooks/use-delete-service.ts`

```typescript
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/services/${id}`, {
        method: "DELETE",
      });

      if (response.status === 400) throw new Error("validation_error");
      if (response.status === 401) throw new Error("unauthorized");
      if (response.status === 403) throw new Error("forbidden");
      if (response.status === 404) throw new Error("not_found");
      if (!response.ok) throw new Error("delete_service_error");

      return response.json() as Promise<{ message: string }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
}
```

### 3. Export — `features/services/index.ts`

Adicionar linha:
```typescript
export { useDeleteService } from "./hooks/use-delete-service";
```

## Migration

**Nenhuma migration necessária.** A coluna `deleted_at` já existe na tabela `services`.

## Complexity Tracking

Sem violações da constituição.
