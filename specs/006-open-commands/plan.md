# Implementation Plan: Comandas Abertas

**Branch**: `006-open-commands` | **Date**: 2026-04-20 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/006-open-commands/spec.md`

## Summary

Implementar o endpoint `GET /api/commands/open` que retorna a lista de comandas abertas (`is_paid = false`) do salão do usuário autenticado, com dados do cliente e contagem de itens. Conectar a página de Recepção ao endpoint via React Query, substituindo os dados mockados com informações reais, utilizando os tokens visuais do Lumy Design System.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x, lucide-react, shadcn/ui (Tailwind v4)  
**Storage**: Supabase Postgres — tabelas `cashier_tickets`, `cashier_ticket_items`, `customers` (cashier_tickets: stub criado em migration 007; precisa de ALTER para adicionar `customer_id` e `open_time`; cashier_ticket_items: stub a criar em migration 009)  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler + Client Component  
**Performance Goals**: Resposta em < 300ms p95 (query simples, ≤ 50 comandas por turno)  
**Constraints**: Sem filtros no MVP; dinheiro em centavos no banco, reais na resposta; datas em UTC  
**Scale/Scope**: ≤ ~50 comandas abertas por salão — sem paginação no MVP

## Constitution Check

- [x] **Arquitetura**: Route Handler (endpoint REST). React Query para cache client-side. Zod valida ausência de params inesperados. Supabase como único backend.
- [x] **Multi-Tenancy**: Todas as queries filtram por `salon_id` obtido do perfil. RLS habilitado nas tabelas.
- [x] **Qualidade**: Sem `any` implícito. Dinheiro em centavos no banco, reais na resposta. Datas UTC.
- [x] **Segurança**: `createServiceRoleClient` usado apenas no Route Handler (servidor). Sem exposição de chaves. Endpoint read-only.
- [x] **Segmentação**: Feature em `features/commands/`. Imports externos via `features/commands/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/006-open-commands/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas
├── data-model.md        ← Schema esperado + tipos TypeScript
├── quickstart.md        ← Guia de implementação, tokens Lumy
├── contracts/
│   └── api.md           ← Contrato REST completo
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
├── 009_update_cashier_tickets.sql    ← ALTER: adicionar customer_id, open_time
└── 010_create_cashier_ticket_items.sql ← Tabela stub de itens de comanda

app/
└── api/
    └── commands/
        └── open/
            └── route.ts              ← Route Handler GET /api/commands/open

features/
└── commands/
    ├── index.ts                      ← Interface pública
    ├── types.ts                      ← OpenCommand, OpenCommandsResponse, etc.
    ├── hooks/
    │   └── use-open-commands.ts      ← useQuery + fetch
    └── components/
        └── open-commands-list.tsx    ← Lista com loading/error/empty states (Lumy design)

app/(dashboard)/recepcao/page.tsx    ← ATUALIZAR: integrar <OpenCommandsList />
```

**Structure Decision**: Feature-first em `features/commands/`. Route Handler em `app/api/commands/open/`. Segue o mesmo padrão de `features/appointments/`.

## Complexity Tracking

Nenhuma violação da constitution identificada.
