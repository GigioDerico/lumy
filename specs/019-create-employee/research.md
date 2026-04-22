# Research: Criar Funcionário

**Branch**: `019-create-employee` | **Date**: 2026-04-22

## Decision 1: Identificador `user_id` na request — resolução para UUID interno

- **Decision**: O `user_id` na request é o `public_id` integer de `profiles`. O handler busca o UUID real via `adminClient.from("profiles").select("user_id").eq("public_id", userPublicId)` antes do INSERT. Armazena `employees.user_id` como UUID (FK `auth.users`).
- **Rationale**: A tabela `profiles` não tem `public_id` — será adicionado via migration. O handler faz lookup intermediário, o que é seguro pois usa `createServiceRoleClient`. Padrão análogo a como `services` resolve `public_id` → UUID internamente.
- **Alternatives considered**: Passar UUID diretamente — expõe identificador interno do Supabase Auth na UI; não ergonômico para admins.

## Decision 2: Migration para `profiles.public_id`

- **Decision**: Criar `supabase/migrations/025_add_public_id_to_profiles.sql` adicionando `public_id integer GENERATED ALWAYS AS IDENTITY` e unique index à tabela `profiles`.
- **Rationale**: Esta feature foi clarificada: `user_id` na request é `profiles.public_id`. Sem a migration, o lookup não é possível. Deve ser a primeira migration desta feature.
- **Alternatives considered**: Usar o `user_id` UUID da tabela profiles diretamente — descartado na clarificação.

## Decision 3: Unique index global em `employees.user_id`

- **Decision**: Adicionar unique index `UNIQUE (user_id) WHERE deleted_at IS NULL` à tabela `employees` via migration `026_employees_user_id_unique.sql`.
- **Rationale**: A clarificação definiu que `user_id` é globalmente único (não por salão). Um `user_id` duplicado no INSERT retorna PostgreSQL error `23505` → mapeado para 409 `duplicate_user`.
- **Alternatives considered**: Unique por `(salon_id, user_id)` — descartado na clarificação.

## Decision 4: Localização do handler POST

- **Decision**: Adicionar `export async function POST()` ao novo arquivo `app/api/employees/route.ts` (mesma rota da feature 018).
- **Rationale**: GET e POST na mesma rota `/api/employees` → mesmo arquivo `route.ts`. Feature 018 criou o arquivo com GET; esta feature adiciona POST no mesmo arquivo.
- **Alternatives considered**: Arquivo separado — violaria o padrão REST do projeto.

## Decision 5: Validações de e-mail duplicado e user_id

- **Decision**: Verificações pré-INSERT sequenciais: (1) se `email` informado → checar duplicata em `employees` do mesmo `salon_id`; (2) se `user_id` informado → buscar profile por `public_id`, verificar existência, checar se já vinculado a outro employee ativo globalmente.
- **Rationale**: Padrão exato do POST de `customers/route.ts` para duplicata de email. Verificação de `user_id` adicional requer SELECT em `profiles` + SELECT em `employees`. Ambas são operações atômicas sem race condition crítica.
- **Alternatives considered**: Tratar via constraint do banco exclusivamente — possível mas produz mensagem de erro menos descritiva.

## Decision 6: UI — Dialog de criação no módulo employees

- **Decision**: Criar `features/employees/components/new-employee-dialog.tsx` espelhando `new-customer-dialog.tsx`. Campos: nome, e-mail, telefone, user_id (integer, opcional). Integrado ao `employees-list.tsx` via botão "Novo Funcionário" com ícone `UserPlus`.
- **Rationale**: Padrão estabelecido. Lumy Design System: `bg-primary` (Plum-600) para botão principal, Dialog do shadcn, react-hook-form + Zod resolver, `Input` do shadcn.
- **Alternatives considered**: Página separada — desnecessário; dialog é o padrão do projeto.

## Decision 7: Hook `useCreateEmployee`

- **Decision**: Criar `features/employees/hooks/use-create-employee.ts` com `useMutation`, invalidando `["employees"]` no `onSuccess`.
- **Rationale**: Padrão de `useCreateCustomer`. Erros mapeados: 409 `duplicate_email` / `duplicate_user`, 400 `validation_error`, 401 `unauthorized`, 403 `forbidden`.
- **Alternatives considered**: Nenhum.
