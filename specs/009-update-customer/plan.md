# Implementation Plan: Atualizar Cliente

**Branch**: `009-update-customer` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/009-update-customer/spec.md`

## Summary

Adicionar `PUT /api/customers/:id` em novo Route Handler dinâmico (`app/api/customers/[id]/route.ts`), com validação Zod do path param `id` (UUID), body completo (`name`, `email`, `phone`, `preferences`), verificação de e-mail duplicado excluindo o próprio cliente, e retorno 200 com `updated_at`. Requer **migration 013** para adicionar a coluna `updated_at` com trigger de auto-update. UI: dialog `EditCustomerDialog` pré-preenchido com dados atuais, acionado por botão de edição em cada linha da listagem via hook `useUpdateCustomer`.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x, react-hook-form, @hookform/resolvers, lucide-react, shadcn/ui (Dialog, Input, Button, Label)  
**Storage**: Supabase Postgres — tabela `customers` (migration 013 adicionará `updated_at`)  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler (PUT) + Client Component (dialog)  
**Performance Goals**: Atualização em < 500ms p95  
**Constraints**: UUID no path obrigatório; unicidade de email por salão excluindo self; PUT completo (sem PATCH)  
**Scale/Scope**: Operação pontual (1 update por vez); sem bulk update

## Constitution Check

- [x] **Arquitetura**: Route Handler REST (PUT em rota dinâmica). React Query `useMutation` para cache. Zod valida path param e body. Supabase como único backend.
- [x] **Multi-Tenancy**: UPDATE filtra por `salon_id` obtido do perfil autenticado. Lookup de existência também filtra por `salon_id`. Cliente de outro salão → 404 (sem vazar dados).
- [x] **Qualidade**: Sem `any` implícito. Formulário usa react-hook-form + zod resolver (constitution §III). Sem dinheiro neste endpoint.
- [x] **Segurança**: `createServiceRoleClient` apenas no Route Handler (servidor). Sem exposição de chaves.
- [x] **Segmentação**: Feature em `features/customers/`. Exports via `features/customers/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/009-update-customer/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas
├── data-model.md        ← Tipos TS + fluxo de dados
├── quickstart.md        ← Guia com código de referência
├── contracts/
│   └── api.md           ← Contrato REST PUT /api/customers/:id
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
└── 013_update_customers_add_updated_at.sql   ← NOVO: coluna updated_at + trigger

app/api/customers/
└── [id]/
    └── route.ts                              ← NOVO: export PUT

features/customers/
├── index.ts                                  ← ATUALIZAR: exportar novos símbolos
├── types.ts                                  ← ATUALIZAR: UpdatedCustomer, UpdateCustomerPayload
├── hooks/
│   └── use-update-customer.ts               ← NOVO: useMutation PUT
└── components/
    ├── customers-list.tsx                    ← ATUALIZAR: botão editar + <EditCustomerDialog />
    └── edit-customer-dialog.tsx             ← NOVO: Dialog pré-preenchido + react-hook-form
```

**Structure Decision**: PUT em segmento dinâmico `[id]` separado do `route.ts` da coleção (padrão Next.js App Router). Feature segue a estrutura já estabelecida de `features/customers/`.

## Complexity Tracking

Nenhuma violação da constitution identificada.
