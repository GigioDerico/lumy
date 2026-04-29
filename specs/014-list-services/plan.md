# Implementation Plan: Listar Serviços

**Branch**: `014-list-services` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/014-list-services/spec.md`

## Summary

Criar `GET /api/services` como Route Handler autenticado, com paginação (`page`, `limit`), busca textual (`search`) e filtro opcional por categoria (`category_id`). O retorno deve incluir metadados de paginação e lista de serviços com dados de categoria. A implementação usará RPC no Supabase para consolidar query + total count com filtros consistentes, aplicando isolamento por `salon_id`, exclusão lógica (`deleted_at`) e apenas serviços ativos (`active = true`). Também requer ajuste de schema da tabela `services` para suportar os campos funcionais do contrato (`description`, `commission_rate`, `active`) e um identificador numérico público para o retorno.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, zod 4.x, @tanstack/react-query 5.x  
**Storage**: Supabase Postgres — update em `public.services` + RPC `get_services_list`  
**Testing**: Verificação manual via quickstart.md (cenários de autenticação/paginação/filtro)  
**Target Platform**: Next.js App Router — Route Handler (`GET /api/services`)  
**Project Type**: web-app (Next.js + Supabase)  
**Performance Goals**: resposta < 1s p95 para até 500 serviços  
**Constraints**: JWT obrigatório; isolamento por `salon_id`; `page` default 1; `limit` default 20 e máximo 100; exclusão lógica via `deleted_at`; apenas `active = true`  
**Scale/Scope**: leitura paginada de catálogo de serviços (sem mutação)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Arquitetura**: Next.js App Router + TypeScript strict + Supabase + React Query + Zod mantidos.
- [x] **Multi-Tenancy**: Endpoint autenticado e filtrado por `salon_id` do usuário.
- [x] **Qualidade**: Validação de query params por Zod; sem `any` implícito; valores monetários mapeados com regra explícita.
- [x] **Segurança**: Chaves de backend permanecem em contexto servidor (Route Handler / RPC) e sem endpoint público para dados de catálogo.
- [x] **Segmentação**: Feature em `features/services/`, exports via `features/services/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/014-list-services/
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
├── 017_update_services_catalog_fields.sql  ← NOVO: description, commission_rate, active, public_id
└── 018_create_get_services_list.sql        ← NOVO: RPC paginada com tenant + filtros

app/api/services/
└── route.ts                                ← NOVO: GET autenticado com query params e resposta paginada

features/services/
├── index.ts                                ← ATUALIZAR: exportar tipos/hook de serviços
├── types.ts                                ← ATUALIZAR: ServiceItem, ServicesResponse, ServicesFilters
└── hooks/
    └── use-services.ts                     ← NOVO: hook de listagem paginada
```

**Structure Decision**: manter o padrão atual do projeto (Route Handlers em `app/api/*`, tipos/hooks em `features/*`) e centralizar a consulta SQL em RPC Supabase para garantir consistência entre lista e contagem total no escopo do salão autenticado.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| `services.id` interno é `uuid`, mas contrato exige `id` inteiro na API | Evita refatoração destrutiva em relacionamentos existentes (`appointments.service_id`), preservando compatibilidade | Alterar PK de `services` para inteiro quebraria FKs e funções já existentes |
