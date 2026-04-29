# Implementation Plan: Dashboard Metrics

**Branch**: `004-dashboard-metrics` | **Date**: 2026-04-20 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/004-dashboard-metrics/spec.md`

## Summary

Implementar o endpoint `GET /api/dashboard/metrics` que agrega métricas operacionais e financeiras do salão (total de vendas, receita, agendamentos do dia, top serviços) e conectar o dashboard existente ao endpoint via React Query, substituindo os dados estáticos atuais. O endpoint é restrito a usuários com `role === 'admin'` e executa todas as queries em paralelo; falha de qualquer query resulta em HTTP 500.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x, date-fns 4.x, lucide-react, shadcn/ui (Tailwind v4)  
**Storage**: Supabase Postgres (tabelas `appointments`, `cashier_tickets`, `services`, `customers` — owned por outras features)  
**Testing**: Vitest (unitário), testes de integração via Supabase local  
**Target Platform**: Next.js App Router, server-side Route Handler  
**Performance Goals**: Resposta do endpoint em < 500ms p95 (queries paralelas)  
**Constraints**: Todas as queries devem filtrar por `salon_id`; dinheiro armazenado em centavos (integer); datas em UTC; timezone de exibição `America/Sao_Paulo`  
**Scale/Scope**: Single-salon por request; dados do salão do admin autenticado

## Constitution Check

- [x] **Arquitetura**: Route Handler (permitido para endpoints HTTP com auth/headers). React Query gerencia cache client-side. Zod valida a resposta. Supabase como único backend.
- [x] **Multi-Tenancy**: Todas as queries filtram por `salon_id` obtido do perfil. RLS habilitado nas tabelas (owned externamente). Nenhum dado de outro salão é acessível.
- [x] **Qualidade**: Sem `any` implícito. `unknown` + type guard onde necessário. Dinheiro em centavos no banco, convertido para reais na resposta. Datas UTC no banco.
- [x] **Segurança**: `createServiceRoleClient` usado apenas no Route Handler (contexto de servidor). Sem exposição de chaves ao bundle. Sem mutações financeiras neste feature (read-only).
- [x] **Segmentação**: Feature em `features/dashboard/`. Imports externos passam por `features/dashboard/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/004-dashboard-metrics/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões de arquitetura e queries SQL
├── data-model.md        ← Schema esperado das tabelas externas + tipos TS
├── quickstart.md        ← Guia de implementação e tokens de design
├── contracts/
│   └── api.md           ← Contrato REST do endpoint
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
app/
└── api/
    └── dashboard/
        └── metrics/
            └── route.ts           ← Route Handler GET /api/dashboard/metrics

features/
└── dashboard/
    ├── index.ts                   ← Interface pública
    ├── types.ts                   ← DashboardMetrics, TopService, TodayAppointments, RevenueByPaymentMethod
    ├── hooks/
    │   └── use-dashboard-metrics.ts  ← useQuery + fetch /api/dashboard/metrics
    └── components/
        ├── kpi-card.tsx           ← Card genérico (título, valor, ícone, tendência)
        ├── metrics-grid.tsx       ← Grid 4 KPIs principais (md:grid-cols-2 xl:grid-cols-4)
        ├── top-services-table.tsx ← Tabela top 10 serviços
        ├── appointments-summary.tsx ← Cards de status de agendamentos do dia
        └── revenue-by-method.tsx  ← Breakdown de receita por método

app/(dashboard)/dashboard/page.tsx  ← ATUALIZAR: integrar DashboardMetricsView
```

**Structure Decision**: Single Next.js App Router project. Feature-first em `features/dashboard/` conforme constitution. Route Handler na convenção `app/api/` do Next.js.

## Complexity Tracking

Nenhuma violação da constitution identificada.
