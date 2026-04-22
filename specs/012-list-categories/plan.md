# Implementation Plan: Listar Categorias

**Branch**: `012-list-categories` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/012-list-categories/spec.md`

## Summary

Criar `GET /api/categories` como Route Handler público (sem autenticação obrigatória) que retorna todas as categorias de serviços ativas, ordenadas alfabeticamente, com contagem de serviços ativos por categoria. Requer nova migration criando a tabela `categories` e adicionando `category_id` nullable em `services`. A query com COUNT via GROUP BY será executada via RPC PL/pgSQL (`get_categories`). Novo módulo `features/services/` com tipos e hook `useCategories`.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x  
**Storage**: Supabase Postgres — nova tabela `categories`; ALTER TABLE `services` add `category_id`; RPC `get_categories`  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler (GET público)  
**Performance Goals**: Resposta em < 500ms p95  
**Constraints**: Sem autenticação obrigatória; categorias são referência global (sem `salon_id`); `category_id` nullable em services (compatibilidade retroativa)  
**Scale/Scope**: Operação de leitura única; volume esperado < 100 categorias

## Constitution Check

- [x] **Arquitetura**: Route Handler REST (GET público). React Query `useQuery`. Supabase como único backend.
- [x] **Multi-Tenancy**: `categories` é tabela de referência global (sem `salon_id`) — justificado (research.md decision 1). `services` mantém `salon_id`. RLS habilitado em `categories` com policy SELECT permissiva.
- [x] **Qualidade**: Sem `any` implícito. Sem formulário. Tipos explícitos para Category e CategoriesResponse.
- [x] **Segurança**: `createServiceRoleClient` no Route Handler. Sem exposição de chaves ao browser.
- [x] **Segmentação**: Feature em `features/services/`. Exports via `features/services/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/012-list-categories/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas
├── data-model.md        ← Schema categories + ALTER services
├── quickstart.md        ← Código de referência (migration, RPC, route, hook)
├── contracts/
│   └── api.md           ← Contrato GET /api/categories
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
└── 015_create_categories.sql   ← NOVO: CREATE TABLE categories + ALTER services + RPC

app/api/categories/
└── route.ts                    ← NOVO: GET handler público

features/services/
├── index.ts                    ← NOVO: exports públicos
├── types.ts                    ← NOVO: Category, CategoriesResponse
└── hooks/
    └── use-categories.ts       ← NOVO: useQuery hook
```

**Structure Decision**: Route Handler em `app/api/categories/route.ts`. Query com COUNT via RPC PL/pgSQL para contornar limitação do query builder do Supabase com GROUP BY. Novo módulo `features/services/` para agrupar tudo relacionado a serviços (categorias agora, mais tarde serviços, funcionários).

## Complexity Tracking

| Violação | Por que necessária | Alternativa mais simples rejeitada porque |
|----------|--------------------|-------------------------------------------|
| Tabela `categories` sem `salon_id` | Categorias são dados de referência global (taxonomia universal do domínio de beleza) | Categorias por salão aumentaria complexidade desnecessariamente e contradiz a spec (SQL sem filtro salon_id) |
| RPC para query com COUNT | O query builder do Supabase não suporta bem GROUP BY com COUNT em JOINs — resulta em código frágil | Raw query via RPC é mais confiável e testável |
