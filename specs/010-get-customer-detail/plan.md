# Implementation Plan: Buscar Cliente por ID

**Branch**: `010-get-customer-detail` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/010-get-customer-detail/spec.md`

## Summary

Adicionar `GET /api/customers/:id` ao Route Handler dinâmico `app/api/customers/[id]/route.ts` (criado pela feature #11), via RPC PL/pgSQL `get_customer_detail` que retorna perfil + métricas + histórico de atendimentos finalizados em uma única query. Requer **migration 013** com a função `get_customer_detail`. UI: página Server Component `app/(dashboard)/clientes/[id]/page.tsx` com Client Component `CustomerDetail`, link no nome do cliente na listagem, e hook `useCustomerDetail` com React Query.

**Nota**: Esta feature depende de `app/api/customers/[id]/route.ts` criado pela feature #11 (009-update-customer). O handler GET é adicionado ao mesmo arquivo.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x, lucide-react, shadcn/ui  
**Storage**: Supabase Postgres — PL/pgSQL RPC `get_customer_detail` (nova migration 013)  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler (GET) + Server/Client Components  
**Performance Goals**: Busca do perfil completo em < 1,5s p95  
**Constraints**: Multi-tenant (salon_id); service_history limitado a 50 finalizados; preços em centavos no banco → reais na API  
**Scale/Scope**: Consulta de recurso único; sem paginação no histórico nesta versão

## Constitution Check

- [x] **Arquitetura**: Route Handler REST (GET em rota dinâmica). React Query `useQuery` para cache client-side. Supabase RPC para query complexa. Server Component para SSR da página de detalhe.
- [x] **Multi-Tenancy**: RPC recebe `p_salon_id` e filtra todos os JOINs por `salon_id`. Cliente de outro salão → retorna NULL → handler retorna 404.
- [x] **Qualidade**: Sem `any` implícito. Sem dinheiro em float no banco (centavos → reais apenas na camada de resposta). Sem formulário neste endpoint.
- [x] **Segurança**: `createServiceRoleClient` apenas no Route Handler. RPC com `SECURITY DEFINER` e `SET search_path = public`.
- [x] **Segmentação**: Feature em `features/customers/`. Exports via `features/customers/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/010-get-customer-detail/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas
├── data-model.md        ← Schema + RPC + tipos TS
├── quickstart.md        ← Código de referência
├── contracts/
│   └── api.md           ← Contrato REST GET /api/customers/:id
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
└── 013_create_get_customer_detail.sql        ← NOVO: RPC get_customer_detail

app/api/customers/[id]/route.ts              ← ATUALIZAR: adicionar export GET
                                                (arquivo criado pela feature #11)

app/(dashboard)/clientes/[id]/
└── page.tsx                                  ← NOVO: página de detalhe (Server Component)

features/customers/
├── index.ts                                  ← ATUALIZAR: exportar novos símbolos
├── types.ts                                  ← ATUALIZAR: CustomerDetailResponse, ServiceHistoryEntry
├── hooks/
│   └── use-customer-detail.ts               ← NOVO: useQuery para GET /api/customers/:id
└── components/
    ├── customers-list.tsx                    ← ATUALIZAR: nome do cliente como <Link>
    └── customer-detail.tsx                  ← NOVO: Client Component da página de detalhe
```

**Structure Decision**: GET adicionado ao mesmo Route Handler dinâmico do PUT (feature #11). Página de detalhe segue o padrão Server Component da listagem. Feature segue estrutura `features/customers/`.

## Complexity Tracking

Nenhuma violação da constitution identificada.

**Dependência**: `app/api/customers/[id]/route.ts` deve ser criado pela feature #11 antes da implementação desta feature. Se executadas em paralelo, criar o arquivo com ambos os handlers juntos.
