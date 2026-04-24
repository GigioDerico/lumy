# Implementation Plan: Registrar Pagamento

**Branch**: `038-register-payment` | **Date**: 2026-04-24 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/038-register-payment/spec.md`

## Summary

Implementar `POST /api/payments` para registrar pagamento em comanda aberta com contrato público numérico (`id`, `comanda_id`). O endpoint aceita `reference` opcional (sem persistência), valida autorização e dados, grava `payment_records` e, quando o acumulado atingir/exceder o total da comanda, executa fechamento completo na mesma transação (`is_paid=true`, `close_time`, comissões e auditoria).

## Technical Context

**Language/Version**: TypeScript 5 strict + Next.js 16.2.4 (App Router).
**Primary Dependencies**: `@supabase/supabase-js` v2, `@supabase/ssr`, Zod v4, React Query v5.
**Storage**: Postgres (Supabase) com tabelas `cashier_tickets`, `cashier_ticket_items`, `payment_records`, `employee_commissions`, `financial_audit_log`.
**Testing**: validação manual via `quickstart.md` + `npm run lint` + `npm run build`.
**Target Platform**: Route Handler server-side (`app/api/payments/route.ts`) consumido por dashboard/web e clientes REST.
**Project Type**: Web app full-stack (Next.js monolito + Supabase).
**Performance Goals**: P95 < 1s para registro de pagamento e eventual fechamento no fluxo normal de salão.
**Constraints**: transação atômica obrigatória para mutação financeira; dinheiro em centavos (`integer`) no banco; datas UTC; isolamento por `salon_id`.
**Scale/Scope**: 1 endpoint novo, 2 migrações de schema/função SQL, ajustes de tipos/hook de commands para invalidar cache.

## Constitution Check

- [X] **Arquitetura**: Next.js App Router + TypeScript strict + Zod + Supabase + React Query mantidos. Endpoint exposto como Route Handler por ser contrato HTTP consumido fora de Server Actions.
- [X] **Multi-Tenancy**: toda leitura/escrita filtrada por `salon_id`; função SQL recebe `p_salon_id` e trava linha da comanda por tenant; RLS nas tabelas financeiras já habilitado.
- [X] **Qualidade**: sem `any`; payload validado por Zod; persistência de valor em centavos; timestamps em UTC.
- [X] **Segurança**: sem exposição de chaves no client; mutação financeira continua gerando `financial_audit_log`.
- [X] **Segmentação**: API em `app/api/payments`; tipos e hooks em `features/commands` mantendo barrel `index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/038-register-payment/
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
    └── payments/
        └── route.ts                              # NOVO

features/
└── commands/
    ├── types.ts                                  # MOD (tipos de pagamento com IDs numéricos)
    ├── hooks/
    │   └── use-register-payment.ts               # NOVO
    └── index.ts                                  # MOD (export hook/tipos)

supabase/
└── migrations/
    ├── 035_add_public_id_to_cashier_and_payments.sql  # NOVO
    └── 036_create_register_payment_fn.sql             # NOVO
```

**Structure Decision**: manter arquitetura atual do projeto (feature-first em `features/` + APIs em `app/api/*`). A regra transacional da mutação financeira será centralizada em função SQL para garantir atomicidade real.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Route Handler em vez de Server Action | Endpoint precisa contrato REST explícito (`POST /api/payments`) e consumo externo ao React Server Action | Server Action acoplaria a mutação ao frontend Next.js e quebraria o contrato da função #36 |
| IDs numéricos em contrato com PKs UUID internas | Requisito clarificado define `id`/`comanda_id` numéricos na API pública | Trocar PKs UUID por inteiro seria migração de alto risco; `public_id` preserva compatibilidade sem quebra de dados |
