# Implementation Plan: Atualizar Serviço

**Branch**: `016-update-service` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/016-update-service/spec.md`

## Summary

Adicionar `PUT /api/services/:id` em um novo Route Handler dinâmico (`app/api/services/[id]/route.ts`) para permitir que administradores atualizem `price`, `commission_rate` e `active` de um serviço existente do próprio salão. O endpoint deve validar o `id` público inteiro (`public_id`), aceitar payload parcial com pelo menos um campo, persistir preço em centavos, retornar 200 com `updated_at` e bloquear conflitos ao reativar serviços que violem a unicidade de nome já garantida pelo índice parcial do banco.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, zod 4.x  
**Storage**: Supabase Postgres — `public.services` + migration `020_update_services_add_updated_at.sql`  
**Testing**: Verificação manual via quickstart.md + `npm run build`  
**Target Platform**: Next.js App Router — Route Handler (`PUT /api/services/:id`)  
**Project Type**: web-app (Next.js + Supabase)  
**Performance Goals**: atualização de serviço em < 500ms p95  
**Constraints**: JWT obrigatório; `role = admin`; `id` no path deve ser inteiro positivo (`public_id`); payload parcial com pelo menos um campo; `price > 0`; `commission_rate` entre 0 e 100; `active` booleano; isolamento por `salon_id`; `updated_at` obrigatório na resposta  
**Scale/Scope**: mutação unitária (um serviço por requisição), sem bulk update

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Arquitetura**: Stack e padrões mantidos (Next.js App Router, TypeScript strict, Supabase, Zod). Uso de Route Handler para mutação é exceção justificada por contrato HTTP externo explícito (`PUT /api/services/:id`).
- [x] **Multi-Tenancy**: Lookup e update filtrados por `salon_id` do usuário autenticado; serviço de outro salão responde 404 sem vazar existência.
- [x] **Qualidade**: Validação Zod do path/body; sem `any` implícito; preço persistido em centavos inteiros; `updated_at` em UTC.
- [x] **Segurança**: JWT obrigatório, autorização admin-only, service role restrita ao ambiente servidor.
- [x] **Segmentação**: Alterações concentradas em `app/api/services/[id]/`, `features/services/` e `supabase/migrations/`.

## Project Structure

### Documentation (this feature)

```text
specs/016-update-service/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── api.md
└── tasks.md
```

### Source Code

```text
supabase/migrations/
└── 020_update_services_add_updated_at.sql      ← NOVO: coluna updated_at + trigger para services

app/api/services/
└── [id]/
    └── route.ts                                ← NOVO: export PUT com path param inteiro público

features/services/
├── types.ts                                    ← ATUALIZAR: UpdateServicePayload + UpdatedService
└── index.ts                                    ← ATUALIZAR: exportar novos tipos
```

**Structure Decision**: manter o padrão atual do projeto para recursos REST em segmentos dinâmicos (`[id]`) e reutilizar o módulo `services` já existente, usando `public_id` como identificador público no path para preservar consistência com a listagem e evitar expor o UUID interno.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Mutação via Route Handler (não Server Action preferencial) | A função exige contrato HTTP explícito `PUT /api/services/:id` consumível por cliente e integrações | Server Action não fornece endpoint REST estável para este contrato |
