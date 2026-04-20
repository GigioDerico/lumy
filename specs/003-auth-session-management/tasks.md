# Tasks: Gerenciamento de Sessão Auth

**Input**: Design documents from `/specs/003-auth-session-management/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

**Organization**: Tarefas agrupadas por user story para implementação e testes independentes.

---

## Phase 1: Setup (Infraestrutura Compartilhada)

**Purpose**: Criar os schemas Zod de reset e estender os tipos compartilhados.

- [x] T001 Adicionar tipos `PasswordResetRequestResult`, `PasswordResetConfirmResult` e `ResetPasswordError` em `features/auth/types.ts`
- [x] T002 [P] Criar schema Zod `ForgotPasswordSchema` e `ResetPasswordSchema` (senha + confirmação) em `features/auth/schemas/reset-password.schema.ts`

**Checkpoint**: Tipos e schemas prontos — todas as actions podem ser implementadas.

---

## Phase 2: Foundational (Bloqueadores)

**Purpose**: Middleware de proteção de rotas e atualização da action de login para honrar `redirectTo` — requisitos que impactam todas as stories.

**⚠️ CRÍTICO**: O middleware deve estar funcional antes das demais features.

- [x] T003 Criar `middleware.ts` na raiz do projeto com Supabase SSR session check, matcher para `/dashboard/**`, `/agenda/**`, `/recepcao/**`, `/finance/**`, `/services/**`, `/mobile/**`, redirect para `/login?redirectTo=<url>` quando sem sessão, e redirect por papel para `/login`/`/register`/`/forgot-password` quando autenticado (implementado em `proxy.ts` + `lib/supabase/middleware.ts` conforme Next.js 16)
- [x] T004 Atualizar `features/auth/actions/sign-in.ts` (feature 001) para ler `?redirectTo` dos search params e redirecionar para essa URL após login bem-sucedido; redirect por papel como fallback (FR-003a)

**Checkpoint**: Rotas protegidas bloqueadas para não autenticados; login redireciona para `redirectTo` quando presente.

---

## Phase 3: User Story 1 — Proteção de Rotas (Priority: P1) 🎯 MVP

**Goal**: Visitantes sem sessão são redirecionados para `/login?redirectTo=<url>`; usuários autenticados acessam rotas protegidas normalmente; sessões expiradas são renovadas silenciosamente.

**Independent Test**: Acessar `localhost:3000/dashboard` sem sessão → verificar redirect para `/login?redirectTo=%2Fdashboard`. Acessar `/login` logado como admin → verificar redirect para `/dashboard`.

### Implementação para US1

- [x] T005 [US1] Validar comportamento do middleware para todos os cenários do contrato: sem sessão → redirect com `redirectTo`; sessão válida → `next()`; token expirado → renovação via `@supabase/ssr` + `next()`; autenticado em `/login` → redirect por papel (veja `contracts/middleware.md` e cenários do quickstart.md)

**Checkpoint**: User Story 1 completamente funcional — 100% das rotas protegidas bloqueam não autenticados (SC-001, SC-006).

---

## Phase 4: User Story 2 — Recuperação de Senha (Priority: P2)

**Goal**: Usuário solicita e-mail de recuperação; clica no link; define nova senha; loga com a nova senha imediatamente.

**Independent Test**: Submeter `admin@test-salon.com` em `/forgot-password` → verificar mensagem de confirmação. Usar link no Inbucket → `/reset-password` → submeter `NovaSenha@123` → redirect para `/login?reset=success`. Reutilizar o mesmo link → mensagem "link expirado ou inválido".

### Implementação para US2

- [x] T006 [US2] Criar Route Handler `app/auth/callback/route.ts`: `GET /auth/callback?code=<pkce_code>&next=/reset-password` → `supabase.auth.exchangeCodeForSession(code)` → redirect para `next`; em caso de erro → redirect para `/forgot-password?error=link-expired` (contrato: `contracts/password-reset-actions.md` — seção Route Handler)
- [x] T007 [US2] Criar Server Action `features/auth/actions/request-password-reset.ts`: aceita `ForgotPasswordInput`, chama `supabase.auth.resetPasswordForEmail(email, { redirectTo: SITE_URL/auth/callback?next=/reset-password })`, retorna `{ success: true }` para qualquer resultado (FR-006 — não revela se e-mail existe); `{ success: false, error: 'SERVER_ERROR' }` apenas em erro inesperado
- [x] T008 [P] [US2] Criar Client Component `features/auth/components/forgot-password-form.tsx`: react-hook-form + `ForgotPasswordSchema`, campo e-mail, submit chama `requestPasswordReset`, exibe mensagem de sucesso "Se este e-mail estiver cadastrado, você receberá um link de redefinição em instantes." com ícone `check-circle` Lucide, cor `--lumy-success` (#16A34A), fundo `--lumy-plum-50` (#F7EFF3)
- [x] T009 [US2] Criar página `app/(auth)/forgot-password/page.tsx`: background cream `#FAF7F5`, card branco centralizado, título "Esqueci minha senha", renderiza `ForgotPasswordForm`, link de volta para `/login`; usa componentes Lumy Design System
- [x] T010 [US2] Criar Server Action `features/auth/actions/confirm-password-reset.ts`: aceita `ResetPasswordInput`, valida com `ResetPasswordSchema`, chama `supabase.auth.updateUser({ password: new_password })`, verifica conta ativa (`is_active` via perfil — FR-008a), em sucesso: `signOut()` + `redirect('/login?reset=success')`; erros: `VALIDATION_ERROR`, `INVALID_SESSION`, `SERVER_ERROR` (contrato: `contracts/password-reset-actions.md`)
- [x] T011 [P] [US2] Criar Client Component `features/auth/components/reset-password-form.tsx`: react-hook-form + `ResetPasswordSchema`, campos "Nova senha" e "Confirmar senha", submit chama `confirmPasswordReset`, erros inline `--lumy-danger` (#DC2626), alert destructive para `INVALID_SESSION` e `SERVER_ERROR` com opção de solicitar novo link; fonte Inter, botão plum `#6F2D5C`
- [x] T012 [US2] Criar página `app/(auth)/reset-password/page.tsx`: background cream `#FAF7F5`, card branco centralizado, título "Criar nova senha", renderiza `ResetPasswordForm`; usa componentes Lumy Design System

**Checkpoint**: Fluxo completo de recuperação de senha funcional — link expira em 1h (SC-003), não reutilizável (SC-004), e-mail chega em < 2 min via Supabase (SC-002).

---

## Phase 5: User Story 3 — Logout (Priority: P2)

**Goal**: Usuário autenticado encerra sessão; é redirecionado para `/login`; sessão anterior não pode mais acessar rotas protegidas.

**Independent Test**: Clicar "Sair" no header → verificar redirect para `/login`. Após logout, acessar `/dashboard` → verificar redirect para `/login`.

### Implementação para US3

- [x] T013 [US3] Criar Server Action `features/auth/actions/logout.ts`: chama `supabase.auth.signOut()` (best-effort), sempre finaliza com `redirect('/login')`; sem parâmetros; sem retorno (contrato: `contracts/logout-action.md`)
- [x] T014 [US3] Criar Client Component `features/auth/components/logout-button.tsx`: `useTransition` para estado de loading, `onClick={() => startTransition(() => logout())}`, disabled quando `isPending`, texto "Sair" / "Saindo…" com spinner; estilo Lumy — default: texto `--lumy-slate` (#667085) + ícone `log-out` Lucide, hover: background `--lumy-plum-50` (#F7EFF3) + texto `--lumy-plum-600` (#6F2D5C); integração no `LumyHeader` (área `lumy-user` — dropdown avatar + nome + papel) conforme `lumy-design-system/project/ui_kits/app/Header.jsx`

**Checkpoint**: Logout encerra sessão e bloqueia reutilização — 100% das sessões pós-logout são inválidas (SC-005).

---

## Phase 6: Polish & Integração

**Purpose**: Exportar novos artefatos e validar o fluxo completo end-to-end.

- [x] T015 [P] Atualizar `features/auth/index.ts` para exportar `requestPasswordReset`, `confirmPasswordReset`, `logout`, `ForgotPasswordForm`, `ResetPasswordForm`, `LogoutButton`
- [x] T016 Executar todos os cenários do `quickstart.md` localmente (`npm run dev` + Supabase local): proteção de rotas, fluxo completo de recuperação de senha via Inbucket (`localhost:54324`), logout + tentativa de reutilizar sessão, hover/loading do botão "Sair" (validado com Supabase local + Mailpit: `/dashboard` sem sessão redireciona para `login?redirectTo`, login seed admin e redirect por papel em `/login`, logout com estado `Saindo…` e bloqueio pós-logout, submit em `/forgot-password` com e-mail recebido no Mailpit, reset concluído em `/login?reset=success`, login com nova senha e reuso do link retornando `otp_expired` no Supabase Auth local)

---

## Dependências & Ordem de Execução

### Dependências entre Phases

- **Phase 1 (Setup)**: Sem dependências — pode iniciar imediatamente
- **Phase 2 (Foundational)**: Depende de Phase 1 — BLOQUEIA todas as stories
- **Phase 3 (US1)**: Depende de Phase 2 — nenhuma dependência em US2/US3
- **Phase 4 (US2)**: Depende de Phase 2 — independente de US1 e US3
- **Phase 5 (US3)**: Depende de Phase 2 — independente de US1 e US2
- **Phase 6 (Polish)**: Depende de todas as stories completas

### Dependências Internas por Story

**US1**: T003 (middleware) → T004 (sign-in redirectTo) → T005 (validação)

**US2**: T006 (callback route) e T007 (request action) podem ser paralelos → T008 (forgot-form) depende de T007 → T009 (forgot-page) depende de T008 → T010 (confirm action) depende de T006 → T011 (reset-form) depende de T010 → T012 (reset-page) depende de T011

**US3**: T013 (logout action) → T014 (logout-button, integração no header)

### Oportunidades de Paralelismo

```bash
# Phase 1 — paralelo
Task: "Estender types.ts" (T001)
Task: "Criar reset-password.schema.ts" (T002)

# Phase 4 US2 — paralelo após Phase 2
Task: "Criar app/auth/callback/route.ts" (T006)
Task: "Criar request-password-reset.ts" (T007)
# Após T007: T008 (forgot-form) e T011 (reset-form) em paralelo
Task: "Criar forgot-password-form.tsx" (T008)
Task: "Criar reset-password-form.tsx" (T011)
```

---

## Estratégia de Implementação

### MVP (Apenas User Story 1)

1. Completar Phase 1: Setup
2. Completar Phase 2: Foundational → middleware + redirectTo
3. Completar Phase 3: US1 → validar proteção de rotas
4. **PARAR E VALIDAR**: 100% das rotas protegidas bloqueando não autenticados

### Entrega Incremental

1. Setup + Foundational → Middleware pronto
2. US1 → Rotas protegidas + redirect para `redirectTo` (MVP!)
3. US2 → Fluxo de recuperação de senha
4. US3 → Logout seguro
5. Polish → Exports + validação end-to-end

---

## Notas

- `[P]` = arquivos diferentes, sem dependências entre si
- Sem novas tabelas de banco de dados — Supabase Auth gerencia tokens internamente
- Supabase local necessário para testar e-mail (Inbucket: `localhost:54324`)
- UI segue estritamente o Lumy Design System: tokens Plum/Rose/Cream, Inter, shadcn/ui preset Nova
- Botão "Sair" integrado no `LumyHeader` — não criar componente de header separado
