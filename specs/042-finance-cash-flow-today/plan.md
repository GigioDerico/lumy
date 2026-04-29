# Implementation Plan: Fluxo de Caixa do Dia

**Branch**: `042-finance-cash-flow-today` | **Date**: 2026-04-24 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/042-finance-cash-flow-today/spec.md`

## Summary

Implementar `GET /api/finance/cash-flow/today` para retornar o fluxo financeiro diário com entradas por método (`dinheiro`, `pix`, `cartao`), saídas (`vales_pagos`, `despesas`, `total`), lucro líquido e detalhamento `por_forma_pagamento`. A solução seguirá o padrão financeiro do projeto: autenticação Supabase SSR, autorização por `profiles.role` (`admin`/`receptionist`), isolamento por `salon_id` e agregação centralizada em função SQL (`rpc`) para manter consistência de cálculo.

## Technical Context

**Language/Version**: TypeScript 5 strict + Next.js 16.2.4 (App Router).  
**Primary Dependencies**: `@supabase/ssr`, `@supabase/supabase-js` v2, Zod v4, React Query v5.  
**Storage**: Supabase Postgres (`cashier_tickets`, `employee_advances`, `profiles`).  
**Testing**: validação manual via `quickstart.md` + `npm run lint` + `npm run build`.  
**Target Platform**: Route Handler server-side em `app/api/finance/cash-flow/today/route.ts` com consumo REST web/mobile.  
**Project Type**: Web app full-stack (Next.js monolito + Supabase).  
**Performance Goals**: P95 < 500ms para cálculo diário por salão em cenário operacional típico.  
**Constraints**: `date` usa `CURRENT_DATE` do banco; `timestamp` em UTC; `saidas.despesas=0`; `por_forma_pagamento.*.saida=0`; dinheiro em centavos no banco e reais no payload; isolamento por `salon_id` obrigatório.  
**Scale/Scope**: 1 endpoint GET novo, 1 função SQL nova de fluxo diário e 1 extensão do módulo `features/finance` (tipos + hook de consulta).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [X] **Arquitetura**: mantém App Router + TypeScript strict + Supabase + Zod + React Query; endpoint REST via Route Handler por contrato externo explícito.
- [X] **Multi-Tenancy**: todas as agregações filtradas por `salon_id` do perfil autenticado; sem leitura cross-tenant.
- [X] **Qualidade**: sem `any`; validação de query/entrada com Zod; valores monetários convertidos centavos→reais apenas na borda da API.
- [X] **Segurança**: `service_role` restrito a contexto servidor; endpoint de leitura (sem mutação financeira/auditoria nova).
- [X] **Segmentação**: API em `app/api/finance/*`; tipos/hook em `features/finance` com export central em `index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/042-finance-cash-flow-today/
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
        └── cash-flow/
            └── today/
                └── route.ts                             # NOVO

features/
└── finance/
    ├── hooks/
    │   └── use-cash-flow-today.ts                      # NOVO
    ├── index.ts                                         # MOD (novo export)
    └── types.ts                                         # MOD (tipos de cash flow)

supabase/
└── migrations/
    └── 041_create_get_cash_flow_today_fn.sql            # NOVO
```

**Structure Decision**: manter padrão atual (Route Handlers em `app/api/*` + módulo financeiro em `features/finance`) e centralizar regra de fluxo diário em RPC SQL para garantir consistência matemática e comportamento estável do contrato.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| RPC SQL para endpoint de leitura | Consolida entradas, saídas e lucro líquido em uma única regra no banco | Múltiplas queries no Route Handler aumentam risco de divergência de cálculo |
| `por_forma_pagamento.*.saida=0` nesta versão | Não há fonte confiável de saída por método no schema atual | Rateio artificial (proporcional/fixo) criaria números sem base transacional |
