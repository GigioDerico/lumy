# Data Model: Registro de Novo Usuário

**Branch**: `002-user-registration` | **Date**: 2026-04-19

## Entidades

### auth.users (Supabase-managed)

Gerenciada pelo Supabase Auth. O `signUp` cria o registro. `name` é armazenado em `raw_user_meta_data`.

| Campo                | Tipo         | Observação                                   |
|----------------------|--------------|-----------------------------------------------|
| id                   | uuid PK      | Gerado pelo Supabase                          |
| email                | text UNIQUE  | Normalizado para lowercase pelo Supabase      |
| raw_user_meta_data   | jsonb        | `{ "name": "Maria da Silva" }`               |
| created_at           | timestamptz  | UTC                                           |

---

### salons *(nova tabela desta feature)*

| Campo       | Tipo                                         | Restrições                        |
|-------------|----------------------------------------------|-----------------------------------|
| id          | uuid PK DEFAULT gen_random_uuid()            | —                                 |
| name        | text NOT NULL                                | Nome do salão (3-255 chars)       |
| created_at  | timestamptz NOT NULL DEFAULT now()           | UTC                               |
| updated_at  | timestamptz NOT NULL DEFAULT now()           | UTC; trigger set_updated_at       |

**RLS Policies**:
```sql
-- Membros do salão leem seu próprio salão
CREATE POLICY "salons: read own"
  ON salons FOR SELECT
  USING (
    id IN (SELECT salon_id FROM profiles WHERE user_id = auth.uid())
  );

-- Admin atualiza seu próprio salão
CREATE POLICY "salons: admin update"
  ON salons FOR UPDATE
  USING (
    id IN (SELECT salon_id FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- INSERT apenas via service_role (RPC register_salon_admin)
```

---

### profiles *(planejado em 001-user-login, com adição de RLS para INSERT)*

| Campo      | Tipo                                          | Restrições                                       |
|------------|-----------------------------------------------|--------------------------------------------------|
| id         | uuid PK DEFAULT gen_random_uuid()             | —                                                |
| user_id    | uuid NOT NULL UNIQUE                          | FK → auth.users(id) ON DELETE CASCADE           |
| salon_id   | uuid NOT NULL                                 | FK → salons(id)                                  |
| name       | text NOT NULL                                 | —                                                |
| role       | text NOT NULL                                 | CHECK IN ('admin','professional','receptionist') |
| is_active  | boolean NOT NULL DEFAULT true                 | —                                                |
| created_at | timestamptz NOT NULL DEFAULT now()            | UTC                                               |
| updated_at | timestamptz NOT NULL DEFAULT now()            | UTC; trigger set_updated_at                       |

---

### RPC: register_salon_admin *(função atômica)*

Cria `salon` + `profile` em uma única transação após `signUp` bem-sucedido.

```sql
CREATE OR REPLACE FUNCTION register_salon_admin(
  p_user_id   uuid,
  p_name      text,
  p_salon_name text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER  -- executa com service_role
AS $$
DECLARE
  v_salon_id uuid;
BEGIN
  -- 1. Criar salão
  INSERT INTO salons (name)
  VALUES (p_salon_name)
  RETURNING id INTO v_salon_id;

  -- 2. Criar profile como admin
  INSERT INTO profiles (user_id, salon_id, name, role, is_active)
  VALUES (p_user_id, v_salon_id, p_name, 'admin', true);

  RETURN jsonb_build_object('salon_id', v_salon_id);
END;
$$;
```

> **Segurança**: `SECURITY DEFINER` permite inserção em `salons` e `profiles` sem expor `service_role` ao client. A Server Action chama via `supabase.rpc('register_salon_admin', {...})` usando o client com `service_role`.

---

## Diagrama de Relacionamento

```
auth.users (Supabase)
    │
    │ 1:1
    ▼
profiles ──────── N:1 ──────► salons
```

---

## Fluxo de Dados — Registro

```
[Register Form]
    │ {name, email, password, confirm_password, salon_name}
    ▼
[Server Action: register]
    │ 1. Zod validate (inclui força de senha + confirm_password match)
    │    └── ERROR → return { success: false, error: 'VALIDATION_ERROR' }
    │ 2. supabase.auth.signUp({ email, password, options: { data: { name } } })
    │    └── error.code === 'user_already_exists' → return { success: false, error: 'EMAIL_ALREADY_EXISTS' }
    │    └── other error → return { success: false, error: 'SERVER_ERROR' }
    │ 3. supabase.rpc('register_salon_admin', { p_user_id, p_name, p_salon_name })
    │    └── ERROR → supabase.auth.admin.deleteUser(userId) + return { success: false, error: 'SERVER_ERROR' }
    │ 4. redirect('/dashboard')
    ▼
[Dashboard] — sessão ativa (Supabase Auth cria sessão no signUp por padrão)
```

---

## Validações Zod — register.schema.ts

```typescript
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/

const RegisterSchema = z.object({
  name:             z.string().min(3).max(255),
  email:            z.string().email().max(255),
  password:         z.string().regex(PASSWORD_REGEX, 'Senha não atende aos requisitos'),
  confirm_password: z.string(),
  salon_name:       z.string().min(3).max(255),
}).refine(d => d.password === d.confirm_password, {
  message: 'As senhas não coincidem',
  path: ['confirm_password'],
})
```

---

## Notas de Migração

- `salons` (003) deve ser criada ANTES de `profiles` (001) caso 001 ainda não tenha sido aplicada (FK dependency).
- Se `profiles` já existir do deploy de 001, a migration 003 pode rodar independentemente.
- A RPC `register_salon_admin` (004) depende de `salons` e `profiles` existirem.
- Trigger `set_updated_at` deve ser aplicado a `salons`.
