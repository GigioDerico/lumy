# Data Model: Gerenciamento de Sessão Auth

**Branch**: `003-auth-session-management` | **Date**: 2026-04-19

## Sem novas tabelas

Esta feature não cria tabelas — toda a persistência de sessão, tokens de recuperação e invalidação de sessão é gerenciada internamente pelo Supabase Auth.

| Funcionalidade | Mecanismo Supabase | Tabela interna |
|----------------|--------------------|----------------|
| Sessões ativas | Cookies HttpOnly via `@supabase/ssr` | `auth.sessions` (Supabase-managed) |
| Token de recuperação | Gerado por `resetPasswordForEmail` | `auth.flow_state` (Supabase-managed, PKCE) |
| Invalidação no logout | `signOut()` limpa cookies e revoga sessão | `auth.sessions` (Supabase-managed) |

---

## Fluxo de dados — Proteção de rotas

```
[Request para rota protegida]
    │
    ▼
[middleware.ts]
    │ createServerClient (lê cookies)
    │ supabase.auth.getUser()
    ├── sem sessão → redirect('/login?redirectTo=<rota>')
    ├── sessão válida → next() (continua)
    └── token expirado → @supabase/ssr renova automaticamente → next()

[Request para /login ou /register com sessão ativa]
    │
    ▼
[middleware.ts]
    └── redirect por papel (admin→/dashboard, pro→/agenda, receptionist→/recepcao)
```

---

## Fluxo de dados — Recuperação de senha (PKCE)

```
[ForgotPasswordForm]
    │ { email }
    ▼
[Server Action: requestPasswordReset]
    │ supabase.auth.resetPasswordForEmail(email, {
    │   redirectTo: 'https://app.lumy.com/auth/callback?next=/reset-password'
    │ })
    │ → sempre retorna success (FR-006: não revela se email existe)
    ▼
[Supabase envia e-mail com link PKCE]
    │
    ▼
[Usuário clica no link → GET /auth/callback?code=xxx&next=/reset-password]
    │
    ▼
[Route Handler: app/auth/callback/route.ts]
    │ supabase.auth.exchangeCodeForSession(code)
    │ → cria sessão temporária de recovery
    └── redirect('/reset-password')

[ResetPasswordForm]
    │ { new_password, confirm_password }
    ▼
[Server Action: confirmPasswordReset]
    │ Zod validate (força de senha)
    │ supabase.auth.updateUser({ password: new_password })
    │ supabase.auth.signOut()  ← encerra sessão de recovery
    └── redirect('/login?reset=success')
```

---

## Fluxo de dados — Logout

```
[LogoutButton] (Client Component no LumyHeader)
    │ chama Server Action via useTransition
    ▼
[Server Action: logout]
    │ supabase.auth.signOut()
    │   → limpa cookies de sessão via @supabase/ssr
    │   → revoga sessão no Supabase
    └── redirect('/login')

[middleware.ts]
    └── próxima request para rota protegida → blocked (sessão inválida)
```

---

## Validações Zod — reset-password.schema.ts

```typescript
// features/auth/schemas/reset-password.schema.ts

const ForgotPasswordSchema = z.object({
  email: z.string().email().max(255),
})

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/

const ResetPasswordSchema = z.object({
  new_password:     z.string().regex(PASSWORD_REGEX, 'Senha não atende aos requisitos'),
  confirm_password: z.string(),
}).refine(d => d.new_password === d.confirm_password, {
  message: 'As senhas não coincidem',
  path: ['confirm_password'],
})
```

---

## Rotas do middleware — matcher config

```typescript
// middleware.ts
export const config = {
  matcher: [
    // Rotas protegidas: bloquear sem sessão
    '/dashboard/:path*',
    '/agenda/:path*',
    '/recepcao/:path*',
    '/finance/:path*',
    '/services/:path*',
    '/mobile/:path*',
    // Rotas auth: redirecionar se já autenticado
    '/login',
    '/register',
    '/forgot-password',
  ],
}
```
