# Implementation Plan: Registro de Novo Usuário

**Branch**: `002-user-registration` | **Date**: 2026-04-19 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/002-user-registration/spec.md`

## Summary

Implementar o fluxo de auto-registro do dono do salão usando Supabase Auth (`signUp`), com criação atômica de usuário + perfil + salão via função RPC do Supabase. O formulário de registro usa react-hook-form + Zod (validação de força de senha) e é construído inteiramente com componentes do **Lumy Design System** (shadcn/ui preset Nova, tokens Plum/Rose/Champagne). Papel `admin` é fixo — o usuário não escolhe.

## Technical Context

**Language/Version**: TypeScript 5 (strict mode)  
**Primary Dependencies**: Next.js 16 App Router, Supabase Auth + @supabase/ssr ^0.10.2, react-hook-form ^7, Zod ^4, shadcn/ui (Lumy preset Nova — plum primário, rose accent, cream background, Inter font)  
**Storage**: Supabase Postgres — `auth.users` (gerenciado) + `salons` + `profiles` + função RPC `register_salon_admin`  
**Testing**: Jest + Testing Library + Supabase local  
**Target Platform**: Web (mobile-friendly — rota pública `/register`)  
**Project Type**: Web application (SaaS multi-tenant)  
**Performance Goals**: Registro completo em < 30 s (SC-001)  
**Constraints**: Papel `admin` fixo; criação atômica via RPC (sem estado parcial); `service_role` key exclusiva em Server Actions  
**Scale/Scope**: Multi-tenant; cada registro cria um novo tenant isolado (salão)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Arquitetura**: Next.js App Router ✅, TypeScript strict ✅, Tailwind + shadcn/ui Lumy ✅, Supabase Auth ✅, React Query (não necessário aqui — mutação pura) ✅, Zod ✅. Registro via Server Action (mutação).
- [x] **Multi-Tenancy**: `salons` table criada nesta feature. `profiles.salon_id uuid NOT NULL` ✅. RLS habilitado em `salons` e `profiles`. Testes de RLS OBRIGATÓRIOS no PR.
- [x] **Qualidade**: Sem `any` implícito. Formulário com react-hook-form + zod. Sem float para dinheiro. `created_at` em UTC via Supabase.
- [x] **Segurança**: `SUPABASE_SERVICE_ROLE_KEY` usada na RPC call dentro da Server Action — nunca no client bundle. Sem mutações financeiras neste feature.
- [x] **Segmentação**: Feature em `features/auth/` (estende a feature 001). Page em `app/(auth)/register/`. Imports via `features/auth/index.ts`.

> **Nota de design**: Todos os componentes de UI DEVEM usar os tokens do Lumy Design System. Referência: `lumy-design-system/project/colors_and_type.css` (Plum: `#6F2D5C`, Rose: `#E96A8D`, Cream: `#FAF7F5`, Inter font). Os componentes shadcn/ui em `components/ui/` já devem refletir esses tokens via Tailwind theme.

## Project Structure

### Documentation (this feature)

```text
specs/002-user-registration/
├── plan.md              ← este arquivo
├── research.md          ← Phase 0 output
├── data-model.md        ← Phase 1 output
├── quickstart.md        ← Phase 1 output
├── contracts/           ← Phase 1 output
│   └── register-action.md
└── tasks.md             ← Phase 2 output (/speckit.tasks)
```

### Source Code (repository root)

```text
app/
├── (auth)/
│   └── register/
│       └── page.tsx           ← página de registro pública

features/
└── auth/
    ├── index.ts               ← interface pública (estende 001-user-login)
    ├── actions/
    │   ├── sign-in.ts         ← já existe (001)
    │   └── register.ts        ← Server Action: valida + chama RPC register_salon_admin
    ├── components/
    │   ├── login-form.tsx     ← já existe (001)
    │   └── register-form.tsx  ← Client Component: react-hook-form + zod + Lumy UI
    ├── schemas/
    │   ├── login.schema.ts    ← já existe (001)
    │   └── register.schema.ts ← Zod schema com validação de força de senha
    └── types.ts               ← estende tipos existentes com RegisterResult, RegisterError

supabase/
├── migrations/
│   ├── 001_create_profiles.sql    ← já planejado (001)
│   ├── 002_create_auth_logs.sql   ← já planejado (001)
│   ├── 003_create_salons.sql      ← nova: tabela salons + RLS
│   └── 004_register_salon_admin.sql ← RPC atômica: cria salon + profile em transação
└── seed.sql                       ← estende seed existente
```

**Structure Decision**: Extensão da feature `auth` existente (001). Mesmo diretório `features/auth/`, novos arquivos. A RPC `register_salon_admin` garante atomicidade sem lógica de rollback na application layer.

## Complexity Tracking

> Nenhuma violação da Constitution. Uma adição justificada:

| Item | Por que é necessário | Alternativa rejeitada |
|------|----------------------|-----------------------|
| Supabase RPC `register_salon_admin` | Criar `auth.user` + `salon` + `profile` atomicamente — evitar estado parcial | Dois SELECTs no Server Action: se criar salon falhar depois do signUp, usuário fica sem salão (viola multi-tenancy) |
