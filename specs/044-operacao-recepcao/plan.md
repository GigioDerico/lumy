# Implementation Plan: Operação de Recepção

**Branch**: `044-operacao-recepcao` | **Date**: 2026-04-26 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `specs/044-operacao-recepcao/spec.md`

## Summary

Implementar a visão operacional da recepção do salão com três endpoints (`GET /api/operacao/recepcao`, `POST /api/operacao/recepcao/chegada`, e `DELETE /api/operacao/recepcao/chegada`) e a interface responsiva correspondente. A feature reutiliza o modelo de agendamentos existente, adiciona uma coluna `arrived_at` para rastrear chegadas, e entrega uma tela mobile-first que permite à recepção visualizar o fluxo do dia, registrar chegadas e desfazê-las quando necessário.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), Next.js 15 (App Router)
**Primary Dependencies**: React 19, Tailwind CSS 3.4 (preset Nova), shadcn/ui (Radix), TanStack Query, Zod, date-fns-tz
**Storage**: Supabase Postgres (multi-tenant)
**Testing**: Jest + React Testing Library (frontend), manual API validation
**Target Platform**: Web (PWA-capable), responsive 320px–1440px+
**Project Type**: Web application (Next.js full-stack)
**Performance Goals**: LCP < 2.5s, GET endpoint < 500ms para 50 atendimentos
**Constraints**: RLS obrigatório em todas as tabelas transacionais; dados isolados por `salon_id`; datas em UTC no banco
**Scale/Scope**: Até ~100 atendimentos/dia por salão; não requer virtualização inicial

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Arquitetura**: Stack usa Next.js App Router, TypeScript strict, Tailwind + shadcn, Supabase, React Query e Zod.
- [x] **Multi-Tenancy**: Tabela `appointments` já tem `salon_id` com NOT NULL; RLS habilitado. Nova coluna `arrived_at` será adicionada à mesma tabela com RLS.
- [x] **Qualidade**: Sem `any` implícito; formulários usam react-hook-form + zod; não envolve valores monetários; datas em UTC.
- [x] **Segurança**: Chaves de API fora do client bundle; não é mutação financeira (sem auditoria obrigatória).
- [x] **Segmentação**: Feature ficará em `features/recepcao/` com barrel export `index.ts`.
- [x] **Responsividade**: Guia `lumy-design-system/project/RESPONSIVIDADE.md` aplicado; breakpoints 320/768/1024 validados na spec.

## Project Structure

### Documentation (this feature)

```text
specs/044-operacao-recepcao/
├── spec.md              # Feature specification
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   ├── get-recepcao.md
│   └── post-chegada.md
└── tasks.md             # Phase 2 output (speckit.tasks)
```

### Source Code (repository root)

```text
features/recepcao/
├── components/
│   ├── recepcao-page.tsx          # Page client component (shell + list + KPIs)
│   ├── recepcao-card.tsx          # Card de atendimento (mobile-first)
│   ├── recepcao-list.tsx          # Lista/tablet layout
│   ├── recepcao-grid.tsx          # Grid desktop
│   ├── registrar-chegada-button.tsx
│   ├── desfazer-chegada-button.tsx
│   └── recepcao-skeleton.tsx
├── hooks/
│   ├── use-recepcao.ts            # TanStack Query hook para GET
│   └── use-registrar-chegada.ts   # Mutation hook para POST
├── types.ts
└── index.ts

app/api/operacao/recepcao/route.ts            # GET handler
app/api/operacao/recepcao/chegada/route.ts    # POST handler (registrar chegada)
app/api/operacao/recepcao/chegada/route.ts    # DELETE handler (desfazer chegada)

supabase/migrations/
└── {next}_add_arrived_at_to_appointments.sql  # Migration nova coluna
```

**Structure Decision**: Single Next.js project com feature-first em `features/recepcao/`. Reutiliza `features/appointments/` para tipos base (Appointment, AppointmentStatus) via import público. Endpoints em `app/api/operacao/recepcao/` seguindo o padrão Route Handler do projeto.

## Complexity Tracking

> No violations identified. All constitution checks pass without justification needed.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
