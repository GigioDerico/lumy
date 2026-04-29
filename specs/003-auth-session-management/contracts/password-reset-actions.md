# Contract: Server Actions — Recuperação de Senha

**Feature**: Gerenciamento de Sessão Auth  
**Date**: 2026-04-19

---

## Action 1: requestPasswordReset

**Caminho**: `features/auth/actions/request-password-reset.ts`

### Input
```typescript
type ForgotPasswordInput = { email: string }  // validado via ForgotPasswordSchema
```

### Output
```typescript
type PasswordResetRequestResult =
  | { success: true }           // sempre retorna true (FR-006 — não revela se e-mail existe)
  | { success: false; error: 'SERVER_ERROR' }
```

### Comportamento

| Condição | Resultado |
|----------|-----------|
| E-mail válido, cadastrado | Supabase envia e-mail com link PKCE; `{ success: true }` |
| E-mail válido, não cadastrado | Supabase não envia nada; `{ success: true }` (idêntico — FR-006) |
| E-mail inválido (Zod) | `{ success: false, error: 'SERVER_ERROR' }` (não expõe detalhes) |
| Erro Supabase | `{ success: false, error: 'SERVER_ERROR' }` |

### Mensagem UI (após sucesso)
> "Se este e-mail estiver cadastrado, você receberá um link de redefinição em instantes."  
> Estilo: `--lumy-success` (#16A34A), ícone `check-circle` (Lucide), fundo `--lumy-plum-50`

---

## Action 2: confirmPasswordReset

**Caminho**: `features/auth/actions/confirm-password-reset.ts`

### Input
```typescript
type ResetPasswordInput = {
  new_password:     string
  confirm_password: string
}  // validado via ResetPasswordSchema (força + match)
```

### Output
```typescript
type PasswordResetConfirmResult =
  | { success: true }
  | { success: false; error: ResetPasswordError }

type ResetPasswordError =
  | 'VALIDATION_ERROR'   // Zod fail (força de senha ou mismatch)
  | 'INVALID_SESSION'    // sem sessão de recovery ativa
  | 'SERVER_ERROR'       // erro Supabase
```

### Comportamento

| Condição | Resultado |
|----------|-----------|
| Senha inválida (Zod) | `{ success: false, error: 'VALIDATION_ERROR' }` |
| Sem sessão de recovery | `{ success: false, error: 'INVALID_SESSION' }` |
| Atualização bem-sucedida | `signOut()` + `redirect('/login?reset=success')` |
| Erro Supabase | `{ success: false, error: 'SERVER_ERROR' }` |

### Mensagens UI

| Código | Mensagem | Estilo Lumy |
|--------|----------|-------------|
| VALIDATION_ERROR | Erro inline por campo | `--lumy-danger` (#DC2626) |
| INVALID_SESSION | "Link expirado ou inválido. Solicite um novo link." | Alert destructive |
| SERVER_ERROR | "Não foi possível atualizar a senha. Tente novamente." | Alert destructive |

---

## Route Handler: /auth/callback

**Caminho**: `app/auth/callback/route.ts`  
**Justificativa Constitution**: Route Handler (não Server Action) — requer leitura de query params HTTP (`code`, `next`) que chegam via URL do e-mail.

### Comportamento
```
GET /auth/callback?code=<pkce_code>&next=/reset-password
→ supabase.auth.exchangeCodeForSession(code)
→ redirect(next ?? '/dashboard')
```

| Condição | Resultado |
|----------|-----------|
| `code` válido | Cria sessão de recovery + redirect para `next` |
| `code` inválido/expirado | redirect('/forgot-password?error=link-expired') |
| `next` ausente | redirect('/dashboard') |
