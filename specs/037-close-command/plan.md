# Implementation Plan: Fechar Comanda

**Branch**: `037-close-command` | **Date**: 2026-04-24 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/037-close-command/spec.md`

## Summary

Implementar `POST /api/commands/:id/close` que fecha uma comanda em aberto marcando `is_paid=true`, gera comissões por item executado, registra 1..N pagamentos (split payment) e produz log de auditoria financeira imutável — tudo em transação atômica via função Postgres. Dois novos artefatos de schema: `employee_commissions` e `payment_records` (ambos com `salon_id` + RLS). Rota consumida por clientes mobile/POS em REST, com React Query no dashboard.

## Technical Context

**Language/Version**: TypeScript 5.7 strict + Next.js 16.2.4 (App Router).
**Primary Dependencies**: `@supabase/ssr`, `@supabase/supabase-js` v2, Zod v4, React Query v5.
**Storage**: Postgres (Supabase) — tabelas `cashier_tickets`, `cashier_ticket_items`, `services`, `employees`, `financial_audit_log` (todas existentes) + `employee_commissions` e `payment_records` (novas).
**Testing**: Validação manual via quickstart + `npx tsc --noEmit`; testes RLS exigidos pela Constitution §II (via cenários SQL documentados).
**Target Platform**: Route Handler serverless (Vercel Edge/Node); consumido por dashboard Next.js e clientes mobile PWA.
**Project Type**: Web application (Next.js App Router monólito) — Route Handler + hook client.
**Performance Goals**: P95 < 1s por fechamento (SC-001), sob carga típica de salão (≤ 50 comandas abertas simultâneas; ≤ 20 itens/comanda).
**Constraints**: Atomicidade transacional obrigatória (FR-006/SC-004); valores monetários em centavos `integer`; datas UTC.
**Scale/Scope**: 1 rota POST, 1 RPC SQL, 2 migrações (tabelas novas + função), 1 hook cliente, 1 tipo de resposta.

## Constitution Check

- [X] **Arquitetura**: Next.js App Router ✓; TypeScript strict ✓; Zod em todos inputs ✓; Supabase único backend ✓; React Query no hook cliente ✓. **Exceção justificada**: Route Handler (não Server Action) porque a função é consumida por clientes REST externos (mobile/POS), conforme especificação original (`POST /api/commands/:id/close`) e padrão já adotado em `commands/open`, `commands/[id]`, `commands/add-service`.
- [X] **Multi-Tenancy**: Ambas as novas tabelas terão `salon_id uuid NOT NULL` + RLS habilitada com policies baseadas no `salon_id` do perfil. Joins sempre filtrados por `salon_id`. RLS tests documentados em `quickstart.md`.
- [X] **Qualidade**: Sem `any`; `price`, `amount`, `total_amount` em centavos INT; `paid_at`/`close_time` em UTC; Zod valida body `payments[]`; nenhum formulário novo (é rota API).
- [X] **Segurança**: `service_role` client apenas no Route Handler (server-side); entrada em `financial_audit_log` gerada atomicamente com os inserts financeiros (Princípio V §Segurança).
- [X] **Segmentação**: Feature pertence a `features/commands/` — tipos em `types.ts`, hook em `hooks/use-close-command.ts`, exports via `index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/037-close-command/
├── plan.md                       # Este arquivo
├── spec.md                       # Especificação clarificada
├── research.md                   # Phase 0 (decisões técnicas)
├── data-model.md                 # Phase 1 (entidades novas + diffs)
├── quickstart.md                 # Phase 1 (cenários de integração)
├── contracts/
│   └── api.md                    # Contrato da rota POST /close
└── tasks.md                      # Criado por /speckit.tasks
```

### Source Code (repository root)

```text
app/
└── api/
    └── commands/
        └── [id]/
            └── close/
                └── route.ts                    # NOVO — POST handler

features/
└── commands/
    ├── index.ts                                # MOD — exportar useCloseCommand + tipos
    ├── types.ts                                # MOD — CloseCommandPayload/Response
    └── hooks/
        └── use-close-command.ts                # NOVO — mutation React Query

supabase/
└── migrations/
    ├── 033_create_commissions_and_payments.sql # NOVO — tabelas + RLS
    └── 034_create_close_cashier_ticket_fn.sql  # NOVO — função transacional
```

**Structure Decision**: Monorepo Next.js feature-first conforme Constitution §Segmentação. A lógica transacional (multi-tabelas, auditoria) é encapsulada em **função Postgres `close_cashier_ticket(...)`** chamada via `.rpc()` — única forma de garantir atomicidade real entre os 4 efeitos colaterais exigidos por FR-006.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Route Handler em vez de Server Action | Clientes REST externos (mobile/POS) consomem `POST /api/commands/:id/close` com JWT | Server Action exigiria cliente Next.js; quebra integração mobile e contrato documentado |
| Função SQL (PL/pgSQL) em vez de encadear chamadas Supabase JS | SC-004 exige 0% estados parciais; apenas transação Postgres garante rollback total em caso de falha | Sequência de `.insert().update()` no JS não é transacional — falhas parciais deixariam comissões sem pagamento ou vice-versa |
