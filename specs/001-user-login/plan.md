# Implementation Plan: Login de Usuário

**Branch**: `001-user-login` | **Date**: 2026-04-19 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/001-user-login/spec.md`

## Summary

Implementar o fluxo de autenticação por e-mail e senha usando Supabase Auth, exposto via Server Action protegida por validação Zod, com página de login construída com react-hook-form e shadcn/ui. O fluxo substitui a abordagem de JWT customizado descrita na especificação técnica original — a Constitution do projeto exige Supabase Auth como único provedor de autenticação.

## Technical Context

**Language/Version**: TypeScript 5 (strict mode)  
**Primary Dependencies**: Next.js 16 App Router, Supabase SSR (@supabase/ssr ^0.10.2), react-hook-form ^7, Zod ^4, shadcn/ui, TanStack React Query v5  
**Storage**: Supabase Postgres — `auth.users` (gerenciado pelo Supabase) + tabela `profiles` (id, user_id, salon_id, name, role, is_active)  
**Testing**: Jest + Testing Library + Supabase local (via `supabase start`)  
**Target Platform**: Web (desktop-first — rota `/dashboard`)  
**Project Type**: Web application (SaaS multi-tenant)  
**Performance Goals**: Login completa em < 3 s em condições normais de rede  
**Constraints**: Nenhuma implementação de JWT customizado; tokens gerenciados pelo Supabase; `service_role` key exclusiva em Server Actions/Route Handlers  
**Scale/Scope**: Multi-tenant (salões de beleza); cada usuário pertence a exatamente um salão

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Arquitetura**: Stack usa Next.js App Router ✅, TypeScript strict ✅, Tailwind + shadcn ✅, Supabase ✅, React Query ✅ e Zod ✅. Login via Server Action (mutação), não Route Handler.
- [x] **Multi-Tenancy**: Tabela `profiles` terá `salon_id uuid NOT NULL`. RLS habilitado. `auth.users` é gerenciado pelo Supabase (fora de RLS customizado). Testes de RLS OBRIGATÓRIOS para `profiles`.
- [x] **Qualidade**: Sem `any` implícito. Formulário de login usa react-hook-form + zod. Sem dinheiro ou datas de negócio neste feature (apenas `created_at` em UTC via Supabase).
- [x] **Segurança**: `SUPABASE_SERVICE_ROLE_KEY` nunca exposta ao client bundle — usada apenas na Server Action de autenticação. Nenhuma mutação financeira neste feature.
- [x] **Segmentação**: Feature code em `features/auth/`; page em `app/(auth)/login/`; imports cruzados via `features/auth/index.ts`.

> **Nota de adequação**: A especificação técnica original descrevia JWT customizado com bcrypt. Este plano usa Supabase Auth conforme mandatado pela Constitution. Os requisitos funcionais (validação de credenciais, tokens com expiração, bloqueio de conta inativa) são todos satisfeitos pelo Supabase Auth.

## Project Structure

### Documentation (this feature)

```text
specs/001-user-login/
├── plan.md              ← este arquivo
├── research.md          ← Phase 0 output
├── data-model.md        ← Phase 1 output
├── quickstart.md        ← Phase 1 output
├── contracts/           ← Phase 1 output
│   └── login-action.md
└── tasks.md             ← Phase 2 output (/speckit.tasks — não criado aqui)
```

### Source Code (repository root)

```text
app/
├── (auth)/
│   └── login/
│       └── page.tsx           ← página de login (Server Component wrapper)
└── (dashboard)/
    └── layout.tsx             ← protected layout (verifica sessão)

features/
└── auth/
    ├── index.ts               ← interface pública da feature
    ├── actions/
    │   └── sign-in.ts         ← Server Action: valida + chama Supabase signInWithPassword
    ├── components/
    │   └── login-form.tsx     ← Client Component: react-hook-form + zod
    ├── schemas/
    │   └── login.schema.ts    ← Zod schema compartilhado action↔form
    └── types.ts               ← tipos públicos (LoginResult, UserSession)

supabase/
├── migrations/
│   └── 001_create_profiles.sql  ← tabela profiles com salon_id + RLS
└── seed.sql                     ← usuário de teste para desenvolvimento
```

**Structure Decision**: Projeto Next.js único (sem separação backend/frontend). Feature-first conforme Constitution: `features/auth/` encapsula toda a lógica de autenticação. `app/(auth)/` usa route groups para layout separado da área autenticada.

## Complexity Tracking

> Nenhuma violação da Constitution identificada. Tabela limpa.
