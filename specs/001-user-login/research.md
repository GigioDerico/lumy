# Research: Login de Usuário

**Branch**: `001-user-login` | **Date**: 2026-04-19

## Decisão 1: Provedor de autenticação

**Decision**: Supabase Auth com `signInWithPassword` (e-mail + senha)  
**Rationale**: Mandatado pela Constitution do projeto. Supabase Auth gerencia tokens JWT, refresh tokens, expiração e revogação de sessões — tudo o que a spec original exigia de uma implementação customizada, já incluso.  
**Alternatives considered**: JWT customizado com bcrypt (descartado — viola a Constitution); NextAuth.js (descartado — duplica o Supabase Auth já configurado).

---

## Decisão 2: Camada de chamada ao Supabase

**Decision**: Server Action (não Route Handler)  
**Rationale**: Login é uma mutação de sessão. A Constitution exige Server Actions para mutações. Route Handlers ficam restritos a webhooks e endpoints com cabeçalhos HTTP específicos.  
**Alternatives considered**: Route Handler `POST /api/auth/login` (descartado — viola preferência da Constitution); client-side `supabase.auth.signInWithPassword` direto (descartado — impede validação server-side e controle centralizado de erros).

---

## Decisão 3: Gerenciamento de sessão no App Router

**Decision**: `@supabase/ssr` com cookies para persistência de sessão no App Router  
**Rationale**: O pacote `@supabase/ssr` (já instalado: ^0.10.2) fornece `createServerClient` e `createBrowserClient` que gerenciam automaticamente o refresh de tokens via cookies — padrão oficial Supabase para Next.js App Router.  
**Alternatives considered**: `@supabase/auth-helpers-nextjs` (deprecated em favor de `@supabase/ssr`); localStorage (inseguro, sem suporte SSR).

---

## Decisão 4: Conta inativa (is_active)

**Decision**: Campo `is_active` na tabela `profiles` (não em `auth.users`); verificação após autenticação bem-sucedida no Supabase, dentro da Server Action  
**Rationale**: `auth.users` é gerenciado pelo Supabase e não expõe `is_active` nativamente. A abordagem: (1) autenticar no Supabase → (2) buscar o profile do usuário → (3) se `is_active = false`, fazer signOut imediatamente e retornar erro `USER_INACTIVE`.  
**Alternatives considered**: Supabase `ban_duration` na tabela `auth.users` (descartado — introduz acoplamento à API interna do Supabase, mais difícil de reverter).

---

## Decisão 5: Validação de formulário

**Decision**: Zod schema compartilhado entre o formulário (Client Component, via react-hook-form zodResolver) e a Server Action  
**Rationale**: Evita duplicação de regras de validação. O mesmo schema valida no client (UX imediata) e no server (segurança). Constitution exige react-hook-form + zod para formulários.  
**Alternatives considered**: Validação manual (proibida pela Constitution); schemas separados para client/server (divergência de regras, manutenção dupla).

---

## Decisão 6: Redirecionamento pós-login

**Decision**: Redirecionar para `/dashboard` após login bem-sucedido via `redirect()` do Next.js na Server Action  
**Rationale**: Server Actions podem chamar `redirect()` que dispara uma resposta 303, mantendo o fluxo server-side e evitando um round-trip extra no client.  
**Alternatives considered**: `router.push('/dashboard')` no client após retorno da action (aceitável mas adiciona round-trip desnecessário); `useRouter` após resposta (equivalente ao anterior).
