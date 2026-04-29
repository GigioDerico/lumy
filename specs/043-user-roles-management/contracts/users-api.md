# Contracts: Users API

**Feature**: 043-user-roles-management  
**Date**: 2026-04-24

---

## Route Handler

### `GET /api/users`

Lista todos os usuários do salon do viewer autenticado. Restrito a `admin`.

**Auth**: Bearer token (Supabase session cookie)  
**Role required**: `admin`

**Response 200**:
```json
{
  "users": [
    {
      "id": 1,
      "name": "Maria Silva",
      "email": "maria@studio.com",
      "role": "admin",
      "is_active": true,
      "invite_pending": false,
      "created_at": "2026-01-15T10:00:00Z"
    },
    {
      "id": 2,
      "name": "João Costa",
      "email": "joao@studio.com",
      "role": "professional",
      "is_active": true,
      "invite_pending": true,
      "created_at": "2026-04-24T14:00:00Z"
    }
  ]
}
```

**Response 401**: Não autenticado  
**Response 403**: Role não é `admin`

---

## Server Actions

### `createUser(input: CreateUserInput)`

Convida novo usuário e cria perfil.

**Input**:
```typescript
{
  name: string;   // 3–255 chars
  email: string;  // valid email
  role: "admin" | "professional" | "receptionist";
}
```

**Success**: `{ success: true }`  
**Errors**:
- `EMAIL_ALREADY_EXISTS` — email já usado neste salon
- `INVITE_FAILED` — falha ao chamar Supabase Admin API
- `UNAUTHORIZED` — viewer não é admin
- `SERVER_ERROR` — erro interno

**Side effects**:
1. Chama `supabase.auth.admin.inviteUserByEmail(email, { data: { name, role, salon_id } })`
2. Insere `profiles` com `user_id` retornado, `role`, `salon_id`, `is_active: true`
3. Email de convite (válido 24h) enviado pelo Supabase

---

### `updateUser(publicId: number, input: UpdateUserInput)`

Altera role e/ou status de um usuário.

**Input**:
```typescript
{
  role?: "admin" | "professional" | "receptionist";
  is_active?: boolean;
}
```

**Success**: `{ success: true }`  
**Errors**:
- `USER_NOT_FOUND` — publicId não pertence ao salon
- `LAST_ADMIN_PROTECTED` — operação removeria o último admin ativo
- `UNAUTHORIZED` — viewer não é admin
- `SERVER_ERROR`

**Side effects** (apenas quando `is_active = false`):
1. Atualiza `profiles.is_active = false`
2. Chama `supabase.auth.admin.updateUserById(userId, { ban_duration: '876600h' })` para invalidar sessões
3. Quando `is_active = true`: chama `ban_duration: 'none'` para desbanir

---

### `resendInvite(publicId: number)`

Reenvia email de convite para usuário com convite pendente.

**Success**: `{ success: true }`  
**Errors**:
- `USER_NOT_FOUND`
- `INVITE_NOT_PENDING` — usuário já aceitou o convite
- `UNAUTHORIZED`
- `SERVER_ERROR`

**Side effects**:
1. Chama `supabase.auth.admin.inviteUserByEmail(email)` novamente (reemite token, invalida anterior)
