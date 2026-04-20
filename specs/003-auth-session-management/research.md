# Research: Gerenciamento de Sessão Auth

**Branch**: `003-auth-session-management` | **Date**: 2026-04-19

## Decisão 1: Middleware de proteção de rotas

**Decision**: `middleware.ts` na raiz do projeto usando `@supabase/ssr` `createServerClient` para ler a sessão via cookies e redirecionar se ausente  
**Rationale**: Padrão oficial Supabase para Next.js App Router. O `matcher` do middleware filtra apenas rotas protegidas. O redirect preserva a URL original em `?redirectTo=`. Usuários autenticados em `/login`/`/register` são redirecionados para a rota por papel (reutiliza lógica de 001).  
**Alternatives considered**: `layout.tsx` com verificação de sessão no Server Component (funciona mas não previne carregamento parcial; middleware é mais rápido e consistente); Route Handler de auth guard (exige chamada explícita em cada página).

---

## Decisão 2: Fluxo de recuperação de senha (PKCE)

**Decision**: Supabase Auth PKCE flow — `resetPasswordForEmail(email, { redirectTo })` → e-mail com link → `/auth/callback` (Route Handler) troca `code` por sessão → redirect para `/reset-password` → `updateUser({ password })` na Server Action  
**Rationale**: Fluxo seguro padrão do Supabase para Next.js App Router. O `resetPasswordForEmail` gera e envia o e-mail automaticamente — sem integração de e-mail third-party. O Route Handler `/auth/callback` é necessário para trocar o `code` PKCE por uma sessão válida antes de redirecionar.  
**Alternatives considered**: Token JWT customizado em `password_resets` table (proibido pela Constitution — duplica Supabase Auth); Magic Link (diferente semântica — loga o usuário, não redefine senha).

---

## Decisão 3: Logout

**Decision**: Server Action `logout()` → `supabase.auth.signOut()` → `redirect('/login')`  
**Rationale**: Server Action é a forma correta para mutações (Constitution). `signOut()` invalida a sessão no Supabase e limpa os cookies via `@supabase/ssr`. Redirect server-side é mais rápido que client-side.  
**Alternatives considered**: Client-side `supabase.auth.signOut()` + `router.push('/login')` (funciona mas adiciona round-trip no client; menos seguro que server-side). `token_blacklist` table (desnecessária — Supabase invalida sessões nativamente).

---

## Decisão 4: Componente de logout — integração com Header Lumy

**Decision**: `LogoutButton` Client Component com `useTransition` que chama a Server Action `logout` e exibe estado de loading — integrado na área `lumy-user` do `LumyHeader`  
**Rationale**: O `LumyHeader` (referência: `lumy-design-system/project/ui_kits/app/Header.jsx`) tem a área `lumy-user` com avatar e nome do usuário. O botão de logout fica como ação no menu dropdown do usuário ou diretamente visível. `useTransition` garante feedback visual sem bloquear a UI durante o signOut.  
**Alternatives considered**: Botão no Sidebar (menos visível, UX mais fraca para logout); Form com `<button formAction={logout}>` (funciona mas sem estado de loading nativo).

---

## Decisão 5: Formulários de recuperação — Lumy Design System

**Decision**: `ForgotPasswordForm` e `ResetPasswordForm` como Client Components com react-hook-form + zod, usando shadcn/ui Input/Button/Form com tokens Lumy  
**Rationale**: Instrução explícita do usuário. Os componentes usam: plum `#6F2D5C` para o botão primário, cream `#FAF7F5` para o background da página (mesmo layout centralizado de `/login`), danger `#DC2626` para erros de validação, Inter font. Reutiliza o layout `app/(auth)/layout.tsx` já criado em 001.  
**Alternatives considered**: Server-rendered forms sem react-hook-form (sem feedback imediato de validação — pior UX); componentes sem Lumy tokens (inconsistência visual).

---

## Decisão 6: Proteção de `/reset-password`

**Decision**: A página `/reset-password` verifica no Server Component se há uma sessão ativa (vinda do callback PKCE). Se não houver → redireciona para `/forgot-password` com mensagem de link inválido/expirado.  
**Rationale**: Previne acesso direto à página de redefinição sem passar pelo fluxo de e-mail. A sessão temporária criada pelo callback PKCE é detectada via `supabase.auth.getSession()`.  
**Alternatives considered**: Verificar presença de `access_token` no hash da URL (client-side apenas, não funciona em SSR; inseguro).
