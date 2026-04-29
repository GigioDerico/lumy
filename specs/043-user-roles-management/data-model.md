# Data Model: Gestão de Roles de Usuários

**Feature**: 043-user-roles-management  
**Date**: 2026-04-24

---

## Tabelas Existentes (sem alteração de schema)

### `public.profiles`

Tabela já existente. Nenhuma coluna nova necessária.

| Coluna | Tipo | Constraints | Observação |
|--------|------|-------------|------------|
| `id` | `uuid` | PK, default gen_random_uuid() | — |
| `user_id` | `uuid` | NOT NULL, UNIQUE, FK auth.users | — |
| `salon_id` | `uuid` | NOT NULL, FK salons | Tenant key |
| `name` | `text` | NOT NULL | — |
| `role` | `text` | NOT NULL, CHECK IN ('admin','professional','receptionist') | — |
| `is_active` | `boolean` | NOT NULL, default true | Controle de acesso |
| `public_id` | `integer` | GENERATED ALWAYS AS IDENTITY | ID exposto em URLs |
| `created_at` | `timestamptz` | NOT NULL, default UTC now | — |
| `updated_at` | `timestamptz` | NOT NULL, atualizado via trigger | — |

**Invariante**: pelo menos 1 `profile` com `role = 'admin'` e `is_active = true` deve existir por `salon_id` a qualquer momento. Enforced em application layer (Server Action).

---

## Alterações de Schema

### Migration 042: Novas RLS policies em `profiles`

```sql
-- Permite admin ler todos os perfis do seu salon (além da policy "read own" existente)
DROP POLICY IF EXISTS "profiles: admin read salon" ON public.profiles;
CREATE POLICY "profiles: admin read salon"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Permite admin atualizar role e is_active dos perfis do seu salon
DROP POLICY IF EXISTS "profiles: admin update salon" ON public.profiles;
CREATE POLICY "profiles: admin update salon"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    salon_id IN (
      SELECT salon_id FROM public.profiles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
```

---

## Entidades de Domínio (Application Layer)

### `UserProfile` (leitura — exposto pela API)

```typescript
type UserProfile = {
  id: number;           // public_id
  name: string;
  email: string;        // de auth.users (via service_role join)
  role: "admin" | "professional" | "receptionist";
  is_active: boolean;
  invite_pending: boolean;  // true quando last_sign_in_at IS NULL
  created_at: string;   // ISO UTC
};
```

### `CreateUserInput` (Zod schema)

```typescript
const CreateUserSchema = z.object({
  name: z.string().trim().min(3).max(255),
  email: z.string().trim().toLowerCase().email().max(255),
  role: z.enum(["admin", "professional", "receptionist"]),
});
```

### `UpdateUserInput` (Zod schema)

```typescript
const UpdateUserSchema = z.object({
  role: z.enum(["admin", "professional", "receptionist"]).optional(),
  is_active: z.boolean().optional(),
}).refine(data => data.role !== undefined || data.is_active !== undefined);
```

---

## State Transitions

```
INVITED (invite_pending=true, is_active=true)
  → ACTIVE (invite_pending=false, is_active=true)   [usuário define senha]
  → INACTIVE (is_active=false)                       [admin desativa]

ACTIVE
  → INACTIVE [admin desativa — sessão invalidada imediatamente]
  → role changed [admin edita role — vigora na próxima sessão]

INACTIVE
  → ACTIVE [admin reativa]
```

---

## Notas de Segurança

- A busca de `email` dos usuários requer `service_role` (via `supabase.auth.admin.listUsers()` ou join com `auth.users`) — executada exclusivamente em Server Action / Route Handler.
- `public_id` é o identificador exposto em URLs; `user_id` (UUID) nunca é exposto ao client.
- O campo `invite_pending` é derivado do `last_sign_in_at` de `auth.users` — não armazenado em `profiles`.
