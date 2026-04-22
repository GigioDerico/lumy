# Implementation Plan: Criar Serviço

**Branch**: `015-create-service` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/015-create-service/spec.md`

## Summary

Adicionar `POST /api/services` ao Route Handler existente de serviços, com autenticação JWT e autorização admin-only por perfil. A criação deve validar payload (nome, preço, duração, comissão, categoria e ativo), aplicar isolamento por `salon_id`, impedir duplicidade de nome para serviços ativos/não removidos no mesmo salão (case-insensitive), persistir preço em centavos e retornar 201 com `id` inteiro público (`public_id`) e metadados do serviço criado.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, zod 4.x  
**Storage**: Supabase Postgres — `public.services` (insert + índice de unicidade parcial), `public.categories` (validação de categoria)  
**Testing**: Verificação manual via quickstart.md + `npm run build`  
**Target Platform**: Next.js App Router — Route Handler (`POST /api/services`)  
**Project Type**: web-app (Next.js + Supabase)  
**Performance Goals**: criação de serviço em < 500ms p95  
**Constraints**: JWT obrigatório, role admin, isolamento por `salon_id`, `price > 0` com até 2 casas decimais, `duration_minutes > 0`, `commission_rate` entre 0 e 100, `category_id` global ativo/não removido, conflito de nome retornando 409  
**Scale/Scope**: mutação unitária (um serviço por requisição)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Arquitetura**: Stack e padrões mantidos (Next.js App Router, TypeScript strict, Supabase, Zod). Uso de Route Handler para mutação é exceção justificada por contrato HTTP externo explícito (`POST /api/services`).
- [x] **Multi-Tenancy**: Criação vinculada ao `salon_id` do usuário autenticado; regra de duplicidade aplicada dentro do mesmo salão.
- [x] **Qualidade**: Validação Zod no body; sem `any` implícito; preço convertido para centavos inteiros no persist.
- [x] **Segurança**: JWT obrigatório, autorização admin-only, service role restrita ao ambiente servidor.
- [x] **Segmentação**: Alterações concentradas em `app/api/services/`, `features/services/` e migrations de `supabase/migrations/`.

## Project Structure

### Documentation (this feature)

```text
specs/015-create-service/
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
└── 019_services_active_name_unique_per_salon.sql   ← NOVO: unicidade parcial por salão (LOWER(name), active=true, deleted_at IS NULL)

app/api/services/
└── route.ts                                         ← ATUALIZAR: adicionar export POST mantendo GET existente

features/services/
├── types.ts                                         ← ATUALIZAR: tipos de payload/response do POST
└── index.ts                                         ← ATUALIZAR: exportar novos tipos (se necessário)
```

**Structure Decision**: manter endpoint REST em Route Handler por exigência contratual da função (#17), reaproveitando o módulo `services` já existente e consolidando a regra crítica de duplicidade no banco via índice único parcial para reduzir risco de race condition.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Mutação via Route Handler (não Server Action preferencial) | A função exige contrato HTTP explícito `POST /api/services` consumível por cliente e integrações | Server Action não fornece endpoint REST estável para este contrato |
