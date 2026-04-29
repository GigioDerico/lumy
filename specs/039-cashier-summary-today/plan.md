# Implementation Plan: Histórico de Caixa do Dia

**Branch**: `039-cashier-summary-today` | **Date**: 2026-04-24 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/039-cashier-summary-today/spec.md`

## Summary

Implementar `GET /api/cashier/summary-today` para retornar consolidado financeiro diário do caixa com abertura (`cash_open`), entradas por método (`dinheiro`, `pix`, `cartao`), despesas (`vales_paid`), totais (`expected_total`, `actual_total`, `difference`) e status `closed`. A abordagem seguirá o padrão já adotado no projeto: autenticação via Supabase SSR, autorização por perfil (`admin`/`receptionist`), isolamento por `salon_id` e agregação centralizada no banco via RPC para manter regras de cálculo e timezone consistentes.

## Technical Context

**Language/Version**: TypeScript 5 strict + Next.js 16.2.4 (App Router, APIs assíncronas do Next 16).  
**Primary Dependencies**: `@supabase/ssr`, `@supabase/supabase-js` v2, Zod v4, React Query v5.  
**Storage**: Supabase Postgres (`cashier_tickets`, `payment_records`, `profiles`, `financial_audit_log`) + estruturas de caixa diário/despesas conforme disponibilidade do schema.  
**Testing**: validação manual via `quickstart.md` + `npm run lint` + `npm run build` + checks SQL de agregação por cenário.  
**Target Platform**: Route Handler server-side em `app/api/cashier/summary-today/route.ts` (consumo web/mobile REST).  
**Project Type**: Web app full-stack (Next.js monolito + Supabase).  
**Performance Goals**: resposta P95 < 500ms para consultas do dia em operação normal de salão.  
**Constraints**: multi-tenant obrigatório (`salon_id`), valores monetários em centavos no banco, saída em reais na API, datas/timestamps em UTC e recorte diário por timezone definido no SQL da função.  
**Scale/Scope**: 1 endpoint GET novo, 1 função SQL de resumo diário, 1 ajuste de tipos/hook para consumo no frontend de caixa.

## Constitution Check

- [X] **Arquitetura**: Next.js App Router + TypeScript strict + Supabase + Zod + React Query mantidos; endpoint implementado como Route Handler (alinhado com padrão do módulo de caixa existente).
- [X] **Multi-Tenancy**: agregações e joins filtrados por `salon_id`; função SQL receberá `p_salon_id`; sem leitura cross-tenant.
- [X] **Qualidade**: sem `any`; validação de entrada/saída tipada; valores convertidos centavos→reais somente na borda da API; datas em formato ISO UTC no payload.
- [X] **Segurança**: `service_role` restrito ao servidor; endpoint é leitura financeira (sem mutação), portanto não adiciona novo requisito de auditoria de escrita.
- [X] **Segmentação**: API em `app/api/cashier/*`; tipos e hook em `features/commands` com re-export via `index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/039-cashier-summary-today/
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
    └── cashier/
        └── summary-today/
            └── route.ts                           # NOVO

features/
└── commands/
    ├── types.ts                                   # MOD (CashierSummaryTodayResponse + tipos auxiliares)
    ├── hooks/
    │   └── use-cashier-summary-today.ts           # NOVO
    └── index.ts                                   # MOD (export do novo hook/tipos)

supabase/
└── migrations/
    └── 037_create_get_cashier_summary_today_fn.sql # NOVO (RPC de agregação diária)
```

**Structure Decision**: manter o padrão atual do repositório (Route Handlers em `app/api/*` + feature-first em `features/*`) e centralizar a regra de cálculo diário em função SQL (`get_cashier_summary_today`) para evitar divergência entre camada API e banco.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| RPC SQL para endpoint de leitura | Regras de agregação diária, timezone e consolidação financeira ficam em um único ponto no banco | Fazer múltiplas queries no Route Handler aumenta risco de inconsistência e duplicação de regra |
| Dependência de estruturas de caixa diário/despesas ainda não explícitas no schema versionado | O contrato exige `cash_open`, `closed` e `vales_paid`; se objetos não existirem localmente, será necessário incorporar/compatibilizar no mesmo ciclo | Ignorar lacuna de schema geraria endpoint incompleto ou com campos fake, quebrando contrato da função #37 |
