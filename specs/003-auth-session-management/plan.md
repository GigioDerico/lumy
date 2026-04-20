# Implementation Plan: Gerenciamento de Sessão Auth

**Branch**: `003-auth-session-management` | **Date**: 2026-04-19 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/003-auth-session-management/spec.md`

## Summary

Completar o módulo de autenticação com três capacidades: (1) middleware de proteção de rotas usando Supabase SSR; (2) fluxo de recuperação de senha em dois passos via Supabase Auth `resetPasswordForEmail` + `updateUser`; (3) logout seguro via `signOut`. Toda UI usa o **Lumy Design System** — tokens Plum/Rose/Cream, Inter, shadcn/ui — incluindo o botão de logout no Header Lumy e formulários nas páginas `(auth)`.

## Technical Context

**Language/Version**: TypeScript 5 strict  
**Primary Dependencies**: Next.js 16 App Router, @supabase/ssr ^0.10.2, Supabase Auth, react-hook-form ^7, Zod ^4, shadcn/ui (Lumy preset Nova)  
**Storage**: Sem novas tabelas — Supabase Auth gerencia sessões e tokens de recuperação internamente  
**Testing**: Jest + Testing Library + Supabase local  
**Target Platform**: Web — páginas `/forgot-password` e `/reset-password` mobile-friendly (rota pública `(auth)`); logout no Header desktop  
**Performance Goals**: Redirecionamento de rota protegida < 1 s (SC-006); e-mail de recuperação < 2 min (SC-002)  
**Constraints**: Sem JWT customizado; sem `token_blacklist` table; sem `password_resets` table; e-mail gerenciado pelo Supabase Auth nativo  
**Scale/Scope**: Multi-tenant — middleware verifica sessão em todas as rotas protegidas

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Arquitetura**: Next.js App Router ✅, TypeScript strict ✅, Tailwind + shadcn/ui Lumy ✅, Supabase Auth ✅, Zod ✅. Middleware = `middleware.ts` (Next.js nativo). Logout = Server Action. Reset = Server Actions (mutações).
- [x] **Multi-Tenancy**: Sem novas tabelas transacionais nesta feature. `middleware.ts` não acessa dados de tenant — apenas valida sessão. RLS não é afetado.
- [x] **Qualidade**: Sem `any`. Formulários com react-hook-form + zod. Sem dinheiro. Sem datas de negócio (sessões gerenciadas pelo Supabase).
- [x] **Segurança**: Supabase Auth gerencia tokens de recuperação (sem implementação custom). `service_role` não exposta ao client. Logout via `signOut()` — sessão invalidada no servidor.
- [x] **Segmentação**: `features/auth/` (extensão de 001/002). `app/(auth)/` para páginas. `app/auth/callback/` para Route Handler de callback PKCE (aceito: requer cabeçalhos HTTP específicos). Imports via `features/auth/index.ts`.

> **Design Lumy**: Páginas de recuperação de senha e logout usam os componentes do Lumy Design System conforme instrução do usuário. Referência: `lumy-design-system/project/colors_and_type.css` e `ui_kits/app/Header.jsx`. Botão de logout integrado ao componente `LumyHeader` (avatar/user-meta area).

## Project Structure

### Documentation (this feature)

```text
specs/003-auth-session-management/
├── plan.md              ← este arquivo
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── middleware.md
│   ├── password-reset-actions.md
│   └── logout-action.md
└── tasks.md             ← /speckit.tasks
```

### Source Code (repository root)

```text
middleware.ts                          ← proteção de rotas (raiz do projeto)

app/
├── (auth)/
│   ├── layout.tsx                     ← já existe (001); reutilizado
│   ├── forgot-password/
│   │   └── page.tsx                   ← página: solicitar recuperação
│   └── reset-password/
│       └── page.tsx                   ← página: definir nova senha
└── auth/
    └── callback/
        └── route.ts                   ← Route Handler: troca code → session (PKCE)

features/
└── auth/
    ├── index.ts                       ← estende interface pública
    ├── actions/
    │   ├── sign-in.ts                 ← 001, inalterado
    │   ├── register.ts                ← 002, inalterado
    │   ├── request-password-reset.ts  ← Step 1: envia e-mail de recuperação
    │   ├── confirm-password-reset.ts  ← Step 2: atualiza senha
    │   └── logout.ts                  ← encerra sessão e redireciona
    ├── components/
    │   ├── login-form.tsx             ← 001, inalterado
    │   ├── register-form.tsx          ← 002, inalterado
    │   ├── forgot-password-form.tsx   ← formulário de solicitação (email)
    │   ├── reset-password-form.tsx    ← formulário de nova senha (pw + confirm)
    │   └── logout-button.tsx          ← Client Component para o Header Lumy
    ├── schemas/
    │   ├── login.schema.ts            ← 001
    │   ├── register.schema.ts         ← 002
    │   └── reset-password.schema.ts   ← Zod: email | new_password + confirm
    └── types.ts                       ← + PasswordResetResult, LogoutResult
```

**Structure Decision**: Extensão da feature `auth` (001/002). `app/auth/callback/route.ts` é Route Handler (justificado: troca de `code` PKCE requer acesso a cabeçalhos HTTP — aceito pela Constitution). Middleware em `middleware.ts` na raiz — padrão Next.js App Router.

## Complexity Tracking

> Uma adição justificada:

| Item | Por que é necessário | Alternativa rejeitada |
|------|----------------------|-----------------------|
| `app/auth/callback/route.ts` (Route Handler) | Fluxo PKCE do Supabase exige troca de `code` por sessão via URL — requer acesso a query params e cabeçalhos HTTP específicos | Server Action (não recebe `code` via URL automaticamente; Supabase SSR exige callback HTTP explícito) |
