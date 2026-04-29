# Implementation Plan: Operação de Recepção

**Branch**: `044-operacao-recepcao` | **Date**: 2026-04-26 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `specs/044-operacao-recepcao/spec.md`

## Summary

Implementar a visão operacional da recepção do salão com endpoints para agendamentos (`GET /api/operacao/recepcao`, `POST/DELETE /api/operacao/recepcao/chegada`) e gerenciamento unificado de comandas (status operacional, contadores unificados, bloqueio de duplicidade). A feature reutiliza o modelo de agendamentos existente, adiciona `arrived_at` para rastrear chegadas, e introduz `status` em `cashier_tickets` para rastrear o fluxo operacional das comandas. Entrega uma tela mobile-first que permite à recepção visualizar o fluxo completo do dia (agendados + walk-ins), registrar chegadas, alterar status de comandas e abrir novas comandas com validação de duplicidade.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), Next.js 15 (App Router)
**Primary Dependencies**: React 19, Tailwind CSS 3.4 (preset Nova), shadcn/ui (Radix), TanStack Query, Zod, date-fns-tz
**Storage**: Supabase Postgres (multi-tenant)
**Testing**: Jest + React Testing Library (frontend), manual API validation
**Target Platform**: Web (PWA-capable), responsive 320px–1440px+
**Project Type**: Web application (Next.js full-stack)
**Performance Goals**: LCP < 2.5s, GET endpoint < 500ms para 50 atendimentos + 20 comandas
**Constraints**: RLS obrigatório em todas as tabelas transacionais; dados isolados por `salon_id`; datas em UTC no banco
**Scale/Scope**: Até ~100 atendimentos/dia + ~50 comandas por salão; não requer virtualização inicial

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
│   ├── post-chegada.md
│   ├── delete-chegada.md
│   ├── put-command-status.md
│   └── post-command-check-duplicate.md
└── tasks.md             # Phase 2 output (speckit.tasks)
```

### Source Code (repository root)

```text
features/recepcao/
├── components/
│   ├── recepcao-page.tsx              # Page client component (shell + list + KPIs)
│   ├── recepcao-card.tsx              # Card de atendimento (mobile-first)
│   ├── recepcao-list.tsx              # Lista/tablet layout
│   ├── recepcao-grid.tsx              # Grid desktop
│   ├── registrar-chegada-button.tsx
│   ├── desfazer-chegada-button.tsx
│   ├── command-status-dropdown.tsx    # Dropdown para alterar status da comanda
│   ├── recepcao-skeleton.tsx
│   └── recepcao-summary-cards.tsx     # KPIs unificados (appointments + commands)
├── hooks/
│   ├── use-recepcao.ts                # TanStack Query hook para GET unificado
│   ├── use-registrar-chegada.ts       # Mutation hook para POST chegada
│   ├── use-desfazer-chegada.ts        # Mutation hook para DELETE chegada
│   ├── use-update-command-status.ts   # Mutation hook para PUT status da comanda
│   └── use-check-duplicate-command.ts # Query hook para verificar comanda duplicada
├── types.ts
└── index.ts

app/api/operacao/recepcao/route.ts              # GET handler (appointments + commands)
app/api/operacao/recepcao/chegada/route.ts      # POST/DELETE handler (chegada)
app/api/commands/[id]/status/route.ts           # PUT handler (status da comanda)
app/api/commands/check-duplicate/route.ts       # GET handler (verifica comanda duplicada)

supabase/migrations/
├── 045_add_arrived_at_to_appointments.sql       # Migration arrived_at
└── 046_add_status_to_cashier_tickets.sql        # Migration status em cashier_tickets
```

**Structure Decision**: Single Next.js project com feature-first em `features/recepcao/`. Reutiliza `features/appointments/` e `features/commands/` para tipos base via import público. Endpoints em `app/api/operacao/recepcao/` e `app/api/commands/` seguindo o padrão Route Handler do projeto.

## Decisions

### 1. Status da Comanda em `cashier_tickets`
- **Decision**: Adicionar coluna `status text NOT NULL DEFAULT 'em_aberto' CHECK (status IN ('em_aberto', 'em_atendimento', 'aguardando_pagamento', 'finalizada', 'cancelada'))` à tabela `cashier_tickets`.
- **Rationale**: A tabela já existe e usa `is_paid` (boolean) + `close_time` para determinar estado. Um campo `status` explícito é mais flexível para o fluxo operacional da recepção (em_aberto → em_atendimento → aguardando_pagamento → finalizada).
- **Impact**: Migration 046. O campo `is_paid` continua existindo para compatibilidade com features de caixa existentes; `status` é o campo operacional da recepção.

### 2. GET `/api/operacao/recepcao` unificado
- **Decision**: O endpoint consulta tanto `appointments` (do dia, todos os status) quanto `cashier_tickets` (do dia, status ≠ finalizada/cancelada) e retorna uma lista unificada no campo `appointments`, com um campo `type: 'appointment' | 'command'` para distinguir.
- **Rationale**: A UI da recepção precisa de uma visão única do fluxo do dia. Retornar em um único endpoint simplifica o frontend e garante atomicidade dos dados.
- **Impact**: O hook `use-recepcao` passa a retornar items mistos. Os cards precisam renderizar condicionalmente com base no `type`.

### 3. Contadores unificados
- **Decision**: Os summary cards (`total`, `aguardando`, `chegada_registrada`, `em_atendimento`, `finalizados`, `cancelados`) somam tanto agendamentos quanto comandas, usando regras de mapeamento:
  - Comanda `em_aberto` → conta como `aguardando`
  - Comanda `em_atendimento` → conta como `em_atendimento`
  - Comanda `finalizada` → conta como `finalizados`
  - Comanda `cancelada` → conta como `cancelados`
- **Rationale**: A recepção precisa de uma visão consolidada da ocupação do salão.
- **Impact**: Lógica no backend do GET endpoint.

### 4. Bloqueio de comanda duplicada
- **Decision**: Antes de inserir nova `cashier_ticket`, verificar se existe registro para o mesmo `customer_id` + `salon_id` com `deleted_at IS NULL` e `status NOT IN ('finalizada', 'cancelada')`. Se existir, retornar 409 com payload `{ error: "duplicate_command", existing_command_id: "...", existing_command_public_id: 123 }`.
- **Rationale**: Previne confusão operacional e pagamentos duplicados.
- **Impact**: Alteração no endpoint `POST /api/commands/open` e no dialog `NewCommandDialog` para exibir mensagem informativa com link para a comanda existente.

## Complexity Tracking

> No violations identified. All constitution checks pass without justification needed.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
