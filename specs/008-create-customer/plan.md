# Implementation Plan: Criar Cliente

**Branch**: `008-create-customer` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/008-create-customer/spec.md`

## Summary

Adicionar `POST /api/customers` no Route Handler existente (mesmo arquivo do GET), com validação Zod de `name` (3–255 chars), `email` (único por salão), `phone` (regex BR) e `preferences` (JSONB opcional). UI: modal `NewCustomerDialog` com `react-hook-form` + Zod resolver, integrado na página `/clientes` via hook `useCreateCustomer` que invalida o cache da listagem após sucesso. **Sem nova migration** — tabela já está completa.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x, react-hook-form, @hookform/resolvers, lucide-react, shadcn/ui (Dialog, Input, Button, Label)  
**Storage**: Supabase Postgres — tabela `customers` (já existe com todos os campos necessários)  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler (POST) + Client Component (modal)  
**Performance Goals**: Criação em < 500ms p95  
**Constraints**: Unicidade de email por salão; `name` obrigatório (3–255 chars); sem nova migration  
**Scale/Scope**: Operação pontual (1 insert por vez); sem bulk create

## Constitution Check

- [x] **Arquitetura**: Route Handler REST (POST no handler existente). React Query `useMutation` para cache. Zod valida body. Supabase como único backend.
- [x] **Multi-Tenancy**: INSERT usa `salon_id` obtido do perfil autenticado. Verificação de duplicata de email filtra por `salon_id`.
- [x] **Qualidade**: Sem `any` implícito. Formulário usa react-hook-form + zod resolver (constitution §III). Sem dinheiro neste endpoint.
- [x] **Segurança**: `createServiceRoleClient` apenas no Route Handler (servidor). Sem exposição de chaves.
- [x] **Segmentação**: Feature em `features/customers/`. Exports via `features/customers/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/008-create-customer/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas
├── data-model.md        ← Tipos TS + fluxo de dados
├── quickstart.md        ← Guia com código de referência
├── contracts/
│   └── api.md           ← Contrato REST POST /api/customers
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
app/api/customers/route.ts              ← ATUALIZAR: adicionar export POST

features/customers/
├── index.ts                            ← ATUALIZAR: exportar novos símbolos
├── types.ts                            ← ATUALIZAR: CreatedCustomer, CreateCustomerPayload
├── hooks/
│   └── use-create-customer.ts          ← NOVO: useMutation + invalidateQueries
└── components/
    ├── customers-list.tsx              ← ATUALIZAR: adicionar <NewCustomerDialog />
    └── new-customer-dialog.tsx         ← NOVO: Dialog + react-hook-form
```

**Structure Decision**: POST adicionado no Route Handler existente (padrão Next.js App Router). Feature segue a estrutura já estabelecida de `features/customers/`.

## Complexity Tracking

Nenhuma violação da constitution identificada.
