# Implementation Plan: Agendamentos do Dia

**Branch**: `005-appointments-today` | **Date**: 2026-04-20 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/005-appointments-today/spec.md`

## Summary

Implementar o endpoint `GET /api/appointments/today` que retorna a lista de agendamentos do dia corrente (UTC-3) do salão do usuário autenticado, com filtros opcionais por colaborador e status. Conectar a página de Agenda ao endpoint via React Query, substituindo os dados mockados com informações reais, utilizando os tokens visuais do Lumy Design System.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x, lucide-react, shadcn/ui (Tailwind v4)  
**Storage**: Supabase Postgres — tabelas `appointments`, `customers`, `services`, `employees` (owned por features #1–5, #24–30)  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler + Client Component  
**Performance Goals**: Resposta em < 300ms p95 (query simples com índices)  
**Constraints**: Filtros validados com Zod; dinheiro em centavos no banco, reais na resposta; datas em UTC; timezone de consulta UTC-3  
**Scale/Scope**: ≤ ~100 agendamentos/dia por salão — sem paginação no MVP

## Constitution Check

- [x] **Arquitetura**: Route Handler (endpoint REST com headers HTTP específicos). React Query para cache client-side. Zod valida query params. Supabase como único backend.
- [x] **Multi-Tenancy**: Todas as queries filtram por `salon_id` obtido do perfil. `employee_id` do filtro nunca escapa do escopo do salão. RLS habilitado nas tabelas (owned externamente).
- [x] **Qualidade**: Sem `any` implícito. Dinheiro em centavos no banco, reais na resposta. Datas UTC.
- [x] **Segurança**: `createServiceRoleClient` usado apenas no Route Handler (servidor). Sem exposição de chaves. Endpoint read-only — sem mutações.
- [x] **Segmentação**: Feature em `features/appointments/`. Imports externos via `features/appointments/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/005-appointments-today/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas (auth roles, PostgREST join, Zod, timezone)
├── data-model.md        ← Schema esperado + tipos TypeScript
├── quickstart.md        ← Guia de implementação, tokens Lumy
├── contracts/
│   └── api.md           ← Contrato REST completo
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
app/
└── api/
    └── appointments/
        └── today/
            └── route.ts           ← Route Handler GET /api/appointments/today

features/
└── appointments/
    ├── index.ts                   ← Interface pública
    ├── types.ts                   ← AppointmentStatus, Appointment, TodayAppointmentsResponse, etc.
    ├── hooks/
    │   └── use-today-appointments.ts  ← useQuery + fetch com filtros opcionais
    └── components/
        └── appointments-list.tsx  ← Lista com loading/error/empty states (Lumy design)

app/(dashboard)/agenda/page.tsx  ← ATUALIZAR: integrar <AppointmentsList />
```

**Structure Decision**: Feature-first em `features/appointments/`. Route Handler em `app/api/appointments/today/`. Segue o mesmo padrão estabelecido por `features/dashboard/`.

## Complexity Tracking

Nenhuma violação da constitution identificada.
