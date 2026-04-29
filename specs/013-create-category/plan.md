# Implementation Plan: Criar Categoria

**Branch**: `013-create-category` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/013-create-category/spec.md`

## Summary

Adicionar handler `POST` ao Route Handler existente `app/api/categories/route.ts` (criado na feature #12). Admin-only. Valida nome via Zod (trim, 1–100 chars). INSERT em `categories` com tratamento de duplicata (erro PostgreSQL 23505 → 409). Requer nova migration `016` para trocar o UNIQUE constraint case-sensitive por índice único funcional em `LOWER(name)`. Novos tipos `CreateCategoryPayload` / `CreatedCategory` e hook `useCreateCategory` no módulo `features/services/`. **Sem nova tabela**.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x  
**Storage**: Supabase Postgres — ALTER constraint em `public.categories` (migration 016); INSERT com RETURNING  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler (POST)  
**Performance Goals**: Criação em < 500ms p95  
**Constraints**: Role admin apenas; unicidade case-insensitive; nome 1–100 chars  
**Scale/Scope**: Operação pontual (1 INSERT por vez)

## Constitution Check

- [x] **Arquitetura**: Route Handler REST (POST adicionado ao arquivo existente). React Query `useMutation`. Supabase como único backend.
- [x] **Multi-Tenancy**: `categories` é tabela global (sem `salon_id`) — violação justificada na feature #12 (tabela de referência). Sem impacto de multi-tenancy nesta feature.
- [x] **Qualidade**: Sem `any` implícito. Zod valida o body. Tipos explícitos `CreateCategoryPayload` e `CreatedCategory`.
- [x] **Segurança**: `createServiceRoleClient` apenas no Route Handler. Role `admin` verificado antes do INSERT.
- [x] **Segmentação**: Feature em `features/services/`. Exports via `features/services/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/013-create-category/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas
├── data-model.md        ← Constraint migration + INSERT flow
├── quickstart.md        ← Código de referência
├── contracts/
│   └── api.md           ← Contrato POST /api/categories
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
└── 016_categories_name_ci_unique.sql   ← NOVO: trocar UNIQUE → UNIQUE LOWER(name)

app/api/categories/
└── route.ts                            ← ATUALIZAR: adicionar export POST

features/services/
├── index.ts                            ← ATUALIZAR: exportar useCreateCategory + novos tipos
├── types.ts                            ← ATUALIZAR: adicionar CreateCategoryPayload, CreatedCategory
└── hooks/
    └── use-create-category.ts          ← NOVO: useMutation POST
```

**Structure Decision**: POST adicionado ao mesmo Route Handler do GET (padrão REST + Next.js App Router). Migration 016 é pequena (apenas DROP CONSTRAINT + CREATE UNIQUE INDEX) — aplicável sem downtime. Sem nova tabela.

## Complexity Tracking

Nenhuma violação da constitution identificada.
