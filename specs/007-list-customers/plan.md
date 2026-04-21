# Implementation Plan: Listar Clientes

**Branch**: `007-list-customers` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/007-list-customers/spec.md`

## Summary

Implementar o endpoint `GET /api/customers` que retorna lista paginada de clientes do salão autenticado, com busca full-text (nome/email/telefone) e métricas de relacionamento (`total_appointments`, `total_spent`, `last_appointment`). A query usa função RPC PL/pgSQL (`get_customers_list`) porque requer agregações com `FILTER` não suportadas pelo PostgREST. A página `/clientes` integra a lista via React Query com input de busca debounced.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x, lucide-react, shadcn/ui (Tailwind v4)  
**Storage**: Supabase Postgres — tabelas `customers` (precisa de ALTER para `email` + `preferences`), `appointments`, `cashier_tickets`; nova função RPC `get_customers_list`  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler + Client Component  
**Performance Goals**: Resposta em < 500ms p95 para salões com até 500 clientes (query com JOINs + GROUP BY)  
**Constraints**: Paginação obrigatória (max 100/página); dinheiro em centavos no banco, reais na resposta; datas UTC  
**Scale/Scope**: ~500 clientes por salão no MVP; virtualização não necessária (paginação limita a 100 rows)

## Constitution Check

- [x] **Arquitetura**: Route Handler REST. React Query para cache. Zod valida todos os query params. Supabase RPC como único mecanismo de acesso.
- [x] **Multi-Tenancy**: Query RPC filtra por `p_salon_id` obtido do perfil autenticado. `customers.salon_id` NOT NULL. RLS habilitado na tabela.
- [x] **Qualidade**: Sem `any` implícito. `total_spent` em centavos no banco, reais na resposta. Datas UTC. RPC com SECURITY DEFINER + search_path fixo.
- [x] **Segurança**: `createServiceRoleClient` usado apenas no Route Handler (servidor). `service_role` key nunca exposta ao client bundle.
- [x] **Segmentação**: Feature em `features/customers/`. Imports externos via `features/customers/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/007-list-customers/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas
├── data-model.md        ← Schema + tipos TypeScript + SQL da RPC
├── quickstart.md        ← Guia de implementação com tokens Lumy
├── contracts/
│   └── api.md           ← Contrato REST completo
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
├── 011_update_customers_add_crm_fields.sql   ← ALTER: email, preferences; índice search
└── 012_create_get_customers_list.sql         ← RPC PL/pgSQL com agregações

app/
└── api/
    └── customers/
        └── route.ts                          ← Route Handler GET /api/customers

app/(dashboard)/clientes/
└── page.tsx                                  ← Server Component; importa <CustomersList />

features/
└── customers/
    ├── index.ts                              ← Interface pública
    ├── types.ts                              ← Customer, CustomersResponse, CustomersFilters
    ├── hooks/
    │   ├── use-customers.ts                  ← useQuery + fetch
    │   └── use-debounce.ts                   ← debounce genérico 300ms
    └── components/
        └── customers-list.tsx                ← Lista com search, paginação, loading/error/empty
```

**Structure Decision**: Feature-first em `features/customers/`. Route Handler em `app/api/customers/`. Segue o padrão de `features/appointments/` e `features/commands/`.

## Complexity Tracking

Nenhuma violação da constitution identificada.

A única decisão não-trivial é o uso de RPC PL/pgSQL (em vez de PostgREST select) — justificada pela necessidade de `COUNT FILTER` e `SUM FILTER` que PostgREST não suporta. É a abordagem mais simples disponível.
