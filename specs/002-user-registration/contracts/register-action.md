# Contract: Server Action — register

**Feature**: Registro de Novo Usuário  
**Date**: 2026-04-19  
**Caminho**: `features/auth/actions/register.ts`

## Visão Geral

Server Action que registra um novo dono de salão na plataforma Lumy. Cria atomicamente: conta Supabase Auth + salão + perfil com papel `admin`.

---

## Input Schema (Zod)

```typescript
// features/auth/schemas/register.schema.ts
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/

const RegisterSchema = z.object({
  name:             z.string().min(3).max(255),
  email:            z.string().email().max(255),
  password:         z.string().regex(PASSWORD_REGEX, 'Senha não atende aos requisitos de segurança'),
  confirm_password: z.string(),
  salon_name:       z.string().min(3).max(255),
}).refine(d => d.password === d.confirm_password, {
  message: 'As senhas não coincidem',
  path: ['confirm_password'],
})

type RegisterInput = z.infer<typeof RegisterSchema>
```

---

## Output Type

```typescript
// features/auth/types.ts (adição)
type RegisterResult =
  | { success: true }
  | { success: false; error: RegisterError }

type RegisterError =
  | 'VALIDATION_ERROR'          // schema inválido
  | 'EMAIL_ALREADY_EXISTS'      // e-mail já cadastrado no Supabase Auth
  | 'INVALID_PASSWORD_STRENGTH' // senha não atende (capturado pelo Zod)
  | 'SERVER_ERROR'              // erro inesperado ou falha da RPC
```

---

## Comportamento

| Condição | Resultado |
|----------|-----------|
| Payload inválido (Zod fail) | `{ success: false, error: 'VALIDATION_ERROR' }` |
| Senha não atende à regex | `{ success: false, error: 'VALIDATION_ERROR' }` ¹ |
| E-mail já cadastrado | `{ success: false, error: 'EMAIL_ALREADY_EXISTS' }` |
| RPC falha após signUp | Rollback (deleteUser) + `{ success: false, error: 'SERVER_ERROR' }` |
| Erro interno inesperado | `{ success: false, error: 'SERVER_ERROR' }` |
| Registro bem-sucedido | `redirect('/dashboard')` (nunca retorna) |

¹ A validação de força de senha é capturada pelo Zod antes de chegar ao Supabase.

---

## Uso no formulário

```typescript
// features/auth/components/register-form.tsx (Client Component)
const form = useForm<RegisterInput>({
  resolver: zodResolver(RegisterSchema),
})

const handleSubmit = async (data: RegisterInput) => {
  const result = await register(data)  // Server Action
  if (result?.success === false) {
    form.setError('root', { message: registerErrorMessages[result.error] })
  }
  // sucesso → redirect automático da Server Action
}
```

---

## Mensagens de Erro (UI — Lumy Design System)

| Código | Mensagem exibida | Estilo |
|--------|------------------|--------|
| VALIDATION_ERROR | "Verifique os campos destacados." | Erro inline por campo (shadcn FormMessage) |
| EMAIL_ALREADY_EXISTS | "Este e-mail já está cadastrado. Faça login ou use outro e-mail." | Alert destructive (border-red, bg-red-50) |
| INVALID_PASSWORD_STRENGTH | "A senha deve ter 8+ caracteres, maiúscula, minúscula, número e símbolo." | Erro inline no campo senha |
| SERVER_ERROR | "Não foi possível criar sua conta. Tente novamente." | Alert destructive |

> **Design**: Todos os alerts e mensagens de erro usam os tokens Lumy — `--lumy-danger: #DC2626` para destructive, `--lumy-border` para bordas, `font-family: Inter`.

---

## Segurança

- `confirm_password` é removido antes de qualquer chamada ao Supabase (nunca enviado ao servidor de auth).
- A RPC `register_salon_admin` usa `SECURITY DEFINER` — sem exposição do `service_role` ao client.
- E-mail é case-insensitive: o Supabase normaliza para lowercase.
- Rollback garante que `auth.users` nunca exista sem `salon` + `profile` associados.
