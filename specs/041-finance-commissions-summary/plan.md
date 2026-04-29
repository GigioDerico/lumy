# Implementation Plan: Listar Comissões (Todos)

**Branch**: `041-finance-commissions-summary` | **Date**: 2026-04-24 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/041-finance-commissions-summary/spec.md`

## Summary

Implementar `GET /api/finance/commissions-summary` para retornar o consolidado de comissões de todos os funcionários ativos do salão, com filtros por período (`day|week|month|all` e `from/to`), descontos de adiantamentos aprovados no período e totais agregados globais. A estratégia seguirá o padrão financeiro atual: autenticação via Supabase SSR, autorização por `profiles.role`, isolamento por `salon_id` e regra de agregação concentrada em função SQL (`rpc`) para manter consistência de cálculo.

## Technical Context

**Language/Version**: TypeScript 5 strict + Next.js 16.2.4 (App Router).  
**Primary Dependencies**: `@supabase/ssr`, `@supabase/supabase-js` v2, Zod v4, React Query v5.  
**Storage**: Supabase Postgres (`employees`, `cashier_ticket_items`, `cashier_tickets`, `services`, `employee_advances`, `profiles`).  
**Testing**: validação manual via `quickstart.md` + `npm run lint` + `npm run build`.  
**Target Platform**: Route Handler server-side em `app/api/finance/commissions-summary/route.ts` com consumo REST web/mobile.  
**Project Type**: Web app full-stack (Next.js monolito + Supabase).  
**Performance Goals**: P95 < 900ms para período mensal com listagem completa de funcionários ativos.  
**Constraints**: somente `admin`; incluir todos os funcionários ativos mesmo com comissão zero; `from/to` prevalece sobre `period`; `period=week` usa segunda-domingo; timezone `America/Sao_Paulo`; dinheiro em centavos no banco e reais na API; nesta versão `paid=false`, `total_paid=0`, `total_pending=total_commissions`.  
**Scale/Scope**: 1 endpoint GET novo, 1 função SQL nova para agregação multi-funcionário e 1 extensão do módulo `features/finance` (tipos + hook de consumo).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [X] **Arquitetura**: mantém App Router + TypeScript strict + Supabase + Zod + React Query; endpoint REST implementado via Route Handler por exigência de contrato externo.
- [X] **Multi-Tenancy**: função SQL e endpoint filtram por `salon_id` do perfil autenticado; sem leitura de dados cross-tenant.
- [X] **Qualidade**: sem `any` implícito; validação de path/query com Zod; valores monetários convertidos centavos→reais apenas na borda da API.
- [X] **Segurança**: `service_role` restrito ao servidor; endpoint é somente leitura (sem nova mutação financeira/auditoria).
- [X] **Segmentação**: domínio financeiro mantido em `features/finance` com export central por `index.ts`; API em `app/api/finance`.

## Project Structure

### Documentation (this feature)

```text
specs/041-finance-commissions-summary/
├── plan.md
├── spec.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── api.md
└── tasks.md
```

### Source Code (repository root)

```text
app/
└── api/
    └── finance/
        └── commissions-summary/
            └── route.ts                                   # NOVO

features/
└── finance/
    ├── hooks/
    │   └── use-commissions-summary.ts                     # NOVO
    ├── index.ts                                           # MOD (export do novo hook/tipos)
    └── types.ts                                           # MOD (tipos de summary global)

supabase/
└── migrations/
    └── 040_create_get_commissions_summary_fn.sql          # NOVO
```

**Structure Decision**: manter o padrão atual (Route Handlers em `app/api/*` e domínio em `features/finance`) e concentrar o cálculo em RPC SQL para evitar divergência de regras de período e de agregação entre API e banco.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| RPC SQL para leitura agregada multi-funcionário | Consolida período, comissão por funcionário, descontos de adiantamentos e totais globais em uma fonte única | Montar múltiplas queries no Route Handler aumenta risco de inconsistência, latência e duplicação de regra |
| Inclusão de funcionários com comissão zero | Requisito funcional definido na clarificação (`B`) | Query apenas com `INNER JOIN` retornaria somente funcionários com movimento e quebraria o contrato |
