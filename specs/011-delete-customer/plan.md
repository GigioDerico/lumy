# Implementation Plan: Deletar Cliente

**Branch**: `011-delete-customer` | **Date**: 2026-04-21 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/011-delete-customer/spec.md`

## Summary

Adicionar `DELETE /api/customers/:id` ao Route Handler dinâmico `app/api/customers/[id]/route.ts` (já existente com GET e PUT). Role restrito a `admin` — receptionist recebe 403. Soft delete via UPDATE de `deleted_at`. UI: botão de exclusão com `AlertDialog` de confirmação no `CustomerDetail`, visível apenas para admin, redireciona para `/clientes` após sucesso. Requer criação de `components/ui/alert-dialog.tsx` e hook `useDeleteCustomer`. **Sem nova migration**.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js 16.2.4 (App Router), @supabase/supabase-js 2.x, @supabase/ssr 0.10.x, @tanstack/react-query 5.x, zod 4.x, radix-ui 1.4.3 (AlertDialog), lucide-react  
**Storage**: Supabase Postgres — UPDATE `customers.deleted_at`; sem nova migration  
**Testing**: Verificação manual via quickstart.md  
**Target Platform**: Next.js App Router — Route Handler (DELETE) + Client Component (AlertDialog)  
**Performance Goals**: Exclusão em < 500ms p95  
**Constraints**: Role admin apenas; soft delete; sem cascade; sem nova migration  
**Scale/Scope**: Operação pontual (1 update por vez)

## Constitution Check

- [x] **Arquitetura**: Route Handler REST (DELETE em rota dinâmica existente). React Query `useMutation`. Supabase como único backend.
- [x] **Multi-Tenancy**: UPDATE filtra por `salon_id` do perfil autenticado. Cliente de outro salão → 0 rows afetadas → 404.
- [x] **Qualidade**: Sem `any` implícito. Sem formulário neste endpoint. AlertDialog do design system.
- [x] **Segurança**: `createServiceRoleClient` apenas no Route Handler. `service_role` key não exposta ao browser.
- [x] **Segmentação**: Feature em `features/customers/`. Exports via `features/customers/index.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/011-delete-customer/
├── plan.md              ← Este arquivo
├── research.md          ← Decisões técnicas
├── data-model.md        ← Transição de estado + fluxo
├── quickstart.md        ← Código de referência
├── contracts/
│   └── api.md           ← Contrato REST DELETE /api/customers/:id
└── tasks.md             ← Gerado por /speckit-tasks
```

### Source Code

```text
app/api/customers/[id]/route.ts              ← ATUALIZAR: adicionar export DELETE

components/ui/alert-dialog.tsx               ← NOVO: AlertDialog (radix-ui)

features/customers/
├── index.ts                                  ← ATUALIZAR: exportar useDeleteCustomer
├── hooks/
│   └── use-delete-customer.ts               ← NOVO: useMutation DELETE
└── components/
    └── customer-detail.tsx                  ← ATUALIZAR: botão exclusão + AlertDialog
                                                (visível apenas para admin)
```

**Structure Decision**: DELETE adicionado ao mesmo Route Handler dinâmico do GET e PUT. AlertDialog segue padrão de `components/ui/dialog.tsx`. Sem nova migration — `deleted_at` já existe na tabela `customers`.

## Complexity Tracking

Nenhuma violação da constitution identificada.
