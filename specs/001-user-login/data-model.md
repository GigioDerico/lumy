# Data Model: Login de Usuário

**Branch**: `001-user-login` | **Date**: 2026-04-19

## Entidades

### auth.users (Supabase-managed)

Gerenciada inteiramente pelo Supabase Auth. Este feature consome, não escreve.

| Campo        | Tipo                     | Observação                              |
|--------------|--------------------------|------------------------------------------|
| id           | uuid PRIMARY KEY         | Gerado pelo Supabase                    |
| email        | text UNIQUE NOT NULL     | E-mail do usuário                        |
| created_at   | timestamptz              | UTC, gerenciado pelo Supabase           |
| last_sign_in_at | timestamptz           | Atualizado automaticamente no sign-in   |

---

### profiles

Extensão dos dados de usuário com campos de negócio do Lumy.

| Campo      | Tipo                         | Restrições                               |
|------------|------------------------------|-------------------------------------------|
| id         | uuid PRIMARY KEY DEFAULT gen_random_uuid() | —               |
| user_id    | uuid NOT NULL UNIQUE         | FK → auth.users(id) ON DELETE CASCADE   |
| salon_id   | uuid NOT NULL                | FK → salons(id); isolamento multi-tenant |
| name       | text NOT NULL                | Nome de exibição do usuário              |
| role       | text NOT NULL                | CHECK IN ('admin','professional','receptionist') |
| is_active  | boolean NOT NULL DEFAULT true | Conta ativa/inativa                     |
| created_at | timestamptz NOT NULL DEFAULT now() | UTC                             |
| updated_at | timestamptz NOT NULL DEFAULT now() | UTC; atualizar via trigger       |

**Índices**:
- `profiles_user_id_idx` ON `profiles(user_id)`
- `profiles_salon_id_idx` ON `profiles(salon_id)`

**RLS Policies**:
```sql
-- Usuário autenticado lê apenas o próprio profile
CREATE POLICY "profiles: read own"
  ON profiles FOR SELECT
  USING (auth.uid() = user_id);

-- Usuário autenticado atualiza apenas o próprio profile
CREATE POLICY "profiles: update own"
  ON profiles FOR UPDATE
  USING (auth.uid() = user_id);

-- Inserção via service_role apenas (onboarding de usuário)
-- Nenhuma policy de INSERT para authenticated — apenas service_role
```

---

## Diagrama de Relacionamento

```
auth.users (Supabase)
    │
    │ 1:1
    ▼
profiles
    │
    │ N:1
    ▼
salons
```

---

## Fluxo de Dados — Login

```
[Login Form]
    │ {email, password}
    ▼
[Server Action: sign-in]
    │ 1. Zod validate
    │ 2. supabase.auth.signInWithPassword({email, password})
    │    ├── ERROR → return {error: 'INVALID_CREDENTIALS'}
    │    └── SUCCESS → user.id disponível
    │ 3. SELECT * FROM profiles WHERE user_id = auth.uid()
    │    ├── NOT FOUND → signOut + return {error: 'USER_NOT_FOUND'}
    │    └── is_active = false → signOut + return {error: 'USER_INACTIVE'}
    │ 4. redirect('/dashboard')
    ▼
[Dashboard] — sessão persistida em cookie via @supabase/ssr
```

---

## Notas de Migração

- `profiles` deve ser criada APÓS `salons` (FK dependency).
- `auth.users` é pré-existente no Supabase — não criar migration para ela.
- Trigger `set_updated_at` deve ser aplicado à tabela `profiles`.
