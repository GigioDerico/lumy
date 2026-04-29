# Implementation Plan: Calcular Comissão de Funcionário

**Branch**: `040-finance-employee-commissions` | **Date**: 2026-04-24 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/040-finance-employee-commissions/spec.md`

## Summary

Implementar `GET /api/finance/commissions/:employee_id` para retornar resumo de comissão de funcionário por período, com detalhamento por serviço, somas de vales (`approved`/`pending`) e valor líquido devido. A solução seguirá o padrão do projeto: autenticação via Supabase SSR, autorização por `profiles.role`, isolamento por `salon_id` e agregação financeira centralizada em função SQL (`rpc`) para manter consistência de cálculo e recorte de período.

## Technical Context

**Language/Version**: TypeScript 5 strict + Next.js 16.2.4 (App Router).  
**Primary Dependencies**: `@supabase/ssr`, `@supabase/supabase-js` v2, Zod v4, React Query v5.  
**Storage**: Supabase Postgres (`employees`, `cashier_ticket_items`, `cashier_tickets`, `services`, `employee_advances`, `profiles`).  
**Testing**: validação manual via `quickstart.md` + `npm run lint` + `npm run build`.  
**Target Platform**: Route Handler server-side (`app/api/finance/commissions/[employee_id]/route.ts`) com consumo REST web/mobile.  
**Project Type**: Web app full-stack (Next.js monolito + Supabase).  
**Performance Goals**: P95 < 700ms para cálculo mensal por funcionário em cenário típico de salão.  
**Constraints**: multi-tenant obrigatório por `salon_id`; dinheiro armazenado em centavos e exposto em reais; `from/to` prevalece sobre `period`; recorte temporal por `America/Sao_Paulo`; `paid` fixo `false` nesta versão.  
**Scale/Scope**: 1 endpoint GET novo, 1 função SQL nova de agregação e 1 pacote de tipos/hook para módulo financeiro.

## Constitution Check

- [X] **Arquitetura**: Next.js App Router + TypeScript strict + Zod + Supabase + React Query mantidos; endpoint REST via Route Handler (contrato explícito exigido pela função #38).
- [X] **Multi-Tenancy**: todas as consultas agregadas filtradas por `salon_id` do perfil autenticado; funcionário de outro salão tratado como não encontrado.
- [X] **Qualidade**: sem `any`; validação de path/query com Zod; valores monetários convertidos centavos→reais na borda da API; `calculated_at` em ISO UTC.
- [X] **Segurança**: `service_role` apenas no servidor; endpoint sem mutação, portanto sem nova escrita de auditoria.
- [X] **Segmentação**: API em `app/api/finance/*`; novo módulo `features/finance` para tipos/hook sem acoplamento com `features/commands`.

## Project Structure

### Documentation (this feature)

```text
specs/040-finance-employee-commissions/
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
        └── commissions/
            └── [employee_id]/
                └── route.ts                                  # NOVO

features/
└── finance/
    ├── hooks/
    │   └── use-employee-commissions.ts                      # NOVO
    ├── index.ts                                             # NOVO
    └── types.ts                                             # NOVO

supabase/
└── migrations/
    └── 039_create_get_employee_commission_summary_fn.sql    # NOVO
```

**Structure Decision**: manter padrão feature-first e isolar domínio financeiro em `features/finance` (novo módulo), evitando sobrecarregar `features/commands`. A regra de cálculo ficará no banco (`rpc`) para evitar divergência de agregação entre API e consultas futuras.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| RPC SQL para endpoint de leitura | Cálculo financeiro agrega múltiplas tabelas com filtros de período e breakdown por serviço; SQL reduz risco de inconsistência | Orquestrar várias queries no Route Handler aumenta complexidade, latência e chance de divergência de regra |
| Campo `paid` sem fonte transacional dedicada | Contrato exige o campo, mas não existe entidade de quitação de comissão por período no schema atual | Omitir/derivar heurística quebraria contrato; nesta versão retorna `false` explícito até existir tabela de pagamentos de comissão |
