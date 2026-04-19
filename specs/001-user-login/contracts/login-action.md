# Contract: Server Action — sign-in

**Feature**: Login de Usuário  
**Date**: 2026-04-19

## Visão Geral

Server Action que autentica um usuário por e-mail e senha. É o único ponto de entrada para criar uma sessão autenticada no Lumy.

**Caminho final implementado**: `features/auth/actions/sign-in.ts`

---

## Input Schema (Zod)

```typescript
// features/auth/schemas/login.schema.ts
const LoginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(6).max(255),
})

type LoginInput = z.infer<typeof LoginSchema>
// { email: string; password: string }
```

---

## Output Type

```typescript
// features/auth/types.ts
type LoginResult =
  | { success: true }                          // redireciona via redirect()
  | { success: false; error: LoginError }

type LoginError =
  | 'INVALID_CREDENTIALS'   // email/senha ausentes ou schema inválido
  | 'UNAUTHORIZED'          // email ou senha incorretos
  | 'USER_NOT_FOUND'        // profile não existe para este auth.user
  | 'USER_INACTIVE'         // profile.is_active = false
  | 'SERVER_ERROR'          // erro inesperado
```

---

## Comportamento

| Condição                               | Resultado                                      |
|----------------------------------------|------------------------------------------------|
| Payload inválido (Zod fail)           | `{ success: false, error: 'INVALID_CREDENTIALS' }` |
| E-mail não cadastrado no Supabase     | `{ success: false, error: 'UNAUTHORIZED' }` ¹  |
| Senha incorreta                       | `{ success: false, error: 'UNAUTHORIZED' }` ¹  |
| Profile não encontrado para o user    | `{ success: false, error: 'USER_NOT_FOUND' }`  |
| `profile.is_active = false`           | `{ success: false, error: 'USER_INACTIVE' }`   |
| Erro interno inesperado               | `{ success: false, error: 'SERVER_ERROR' }`    |
| Autenticação bem-sucedida             | `redirect('/dashboard')` (nunca retorna)       |

¹ E-mail não encontrado e senha incorreta retornam o mesmo código para não revelar se o e-mail existe.

---

## Uso no formulário

```typescript
// features/auth/components/login-form.tsx (Client Component)
const form = useForm<LoginInput>({
  resolver: zodResolver(LoginSchema),
})

const handleSubmit = async (data: LoginInput) => {
  const result = await signIn(data)  // Server Action
  if (result?.success === false) {
    form.setError('root', { message: errorMessages[result.error] })
  }
  // sucesso → redirect automático da Server Action
}
```

---

## Mensagens de Erro (UI)

| Código             | Mensagem exibida ao usuário                         |
|--------------------|-----------------------------------------------------|
| INVALID_CREDENTIALS | "Preencha e-mail e senha para continuar."          |
| UNAUTHORIZED        | "E-mail ou senha incorretos."                      |
| USER_NOT_FOUND      | "E-mail ou senha incorretos."                      |
| USER_INACTIVE       | "Sua conta está inativa. Contate o administrador." |
| SERVER_ERROR        | "Ocorreu um erro. Tente novamente em instantes."   |

---

## Segurança

- A Server Action NUNCA expõe ao cliente a distinção entre e-mail inexistente e senha errada.
- `supabase.createServerClient` usa `SUPABASE_SERVICE_ROLE_KEY` apenas para buscar o profile — nunca no client bundle.
- Sessão persistida em cookie HttpOnly via `@supabase/ssr`.
