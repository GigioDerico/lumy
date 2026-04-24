# Implementation Plan: Gestão de Roles de Usuários

**Branch**: `043-user-roles-management` | **Date**: 2026-04-24 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/043-user-roles-management/spec.md`

## Summary

Implementar gestão completa de usuários no painel administrativo do Lumy. O fluxo de registro já cria o primeiro usuário como `admin` via `register_salon_admin` RPC. Esta feature adiciona: (1) página de gestão de usuários acessível apenas a admins, (2) capacidade de convidar novos usuários com qualquer role via Supabase Invite API, (3) edição de role e ativação/desativação de usuários existentes, e (4) políticas RLS ampliadas para que admins leiam e atualizem todos os perfis do seu salon.

## Technical Context

**Language/Version**: TypeScript 5.x strict  
**Primary Dependencies**: Next.js App Router, Supabase JS v2 (Admin API), react-hook-form, Zod v4, React Query v5, shadcn/ui  
**Storage**: PostgreSQL via Supabase — tabela `profiles` existente (`user_id`, `salon_id`, `name`, `role`, `is_active`, `public_id`)  
**Testing**: Playwright (E2E) + Vitest (unit); testes de RLS obrigatórios  
**Target Platform**: Web — dashboard desktop-primary, mobile-responsive  
**Project Type**: web-service (Next.js fullstack)  
**Performance Goals**: Lista de usuários carrega em < 1s; convite enviado em < 2s após submissão  
**Constraints**: Sessão do usuário desativado deve ser invalidada imediatamente; último admin do salon não pode ser rebaixado/desativado  
**Scale/Scope**: Salões com até ~50 usuários (não requer virtualização)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Arquitetura**: Stack usa Next.js App Router, TypeScript strict, Tailwind + shadcn, Supabase, React Query e Zod — tudo respeitado nesta feature.
- [x] **Multi-Tenancy**: `profiles` já tem `salon_id`. RLS existente; novas policies serão adicionadas. Testes de RLS incluídos no plano.
- [x] **Qualidade**: Sem `any`. Formulários usam react-hook-form + zod. Nenhum valor monetário. Datas em UTC.
- [x] **Segurança**: `supabase.auth.admin` (service_role) fica exclusivamente em Server Actions. Desativação invalida sessão via Admin API.
- [x] **Segmentação**: Feature em `features/users/`; imports cruzados via `index.ts`.
- [x] **Responsividade**: Guia `lumy-design-system/project/RESPONSIVIDADE.md` aplicado; padrão table→cards para mobile.

## Project Structure

### Documentation (this feature)

```text
specs/043-user-roles-management/
├── plan.md              ← este arquivo
├── research.md          ← Phase 0
├── data-model.md        ← Phase 1
├── contracts/           ← Phase 1
│   └── users-api.md
└── tasks.md             ← gerado por /speckit.tasks
```

### Source Code

```text
features/users/
├── index.ts
├── types.ts
├── schemas/
│   └── create-user.schema.ts
├── actions/
│   ├── create-user.ts          ← Server Action: convida + cria profile
│   ├── update-user.ts          ← Server Action: altera role ou is_active
│   └── resend-invite.ts        ← Server Action: reenvia convite expirado
├── hooks/
│   └── use-users.ts            ← React Query: GET /api/users
└── components/
    ├── users-management.tsx    ← container principal
    ├── users-list.tsx          ← lista com cards mobile / table desktop
    ├── create-user-dialog.tsx  ← form: nome, email, role
    └── edit-user-dialog.tsx    ← form: alterar role + ativar/desativar

app/(dashboard)/usuarios/
└── page.tsx                    ← RSC com getViewerRole guard

app/api/users/
├── route.ts                    ← GET: lista usuários do salon
└── [id]/route.ts               ← (não usado — mutations via Server Actions)

supabase/migrations/
├── 042_profiles_rls_admin_policies.sql
└── 043_create_invite_user_fn.sql   ← RPC helper (opcional)
```

**Structure Decision**: Single Next.js App Router project com feature-first segmentation. Mutations via Server Actions (conforme constitution). Leitura da lista via Route Handler para aproveitar React Query no client.

## Complexity Tracking

> Sem violações da constitution.

---

## Phase 0: Research

Resultados consolidados em [research.md](./research.md).

---

## Phase 1: Design & Contracts

Artefatos em [data-model.md](./data-model.md) e [contracts/users-api.md](./contracts/users-api.md).
