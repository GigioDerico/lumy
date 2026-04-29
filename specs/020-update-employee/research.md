# Research: Atualizar Funcionário

**Branch**: `020-update-employee` | **Date**: 2026-04-22

## Decision 1: Localização do handler PUT

- **Decision**: Criar `app/api/employees/[id]/route.ts` com `export async function PUT()`.
- **Rationale**: Rota dinâmica `/api/employees/:id` → arquivo separado `[id]/route.ts`. Padrão do projeto: `app/api/services/[id]/route.ts` (PUT existente), `app/api/customers/[id]/route.ts` (GET + PUT + DELETE). A rota de coleção (`/api/employees`) já está em `app/api/employees/route.ts` (features 018/019).
- **Alternatives considered**: Mesmo arquivo da coleção — impossível, rotas dinâmicas exigem `[id]/route.ts` separado.

## Decision 2: Identificador do funcionário na URL — `public_id` integer

- **Decision**: Usar `public_id` (integer) como `:id` na URL, validado com `z.coerce.number().int().min(1)`. Filtrar com `.eq("public_id", employeeId)`.
- **Rationale**: Padrão estabelecido em toda a API: `services` usa `public_id`, customers usa UUID interno como id público. Para employees, a feature 018 retorna `public_id` como `id` na response. Consistência obrigatória.
- **Alternatives considered**: UUID interno — nunca exposto; inconsistente com o que a feature 018 retorna.

## Decision 3: Migration para `updated_at` em `employees`

- **Decision**: Criar `supabase/migrations/027_employees_add_updated_at.sql` adicionando `updated_at timestamptz NOT NULL DEFAULT now()` e trigger `set_updated_at` à tabela `employees`.
- **Rationale**: A tabela `employees` (migration 006) não tem `updated_at`. A response do PUT inclui `updated_at`. O trigger `set_updated_at()` já existe (criado em migration 001 para `profiles`) — basta referenciar na nova migration.
- **Alternatives considered**: Atualizar `updated_at` manualmente no UPDATE — frágil; trigger é o padrão do projeto.

## Decision 4: Validação "ao menos um campo"

- **Decision**: Usar `.refine()` do Zod: `payload.name !== undefined || payload.email !== undefined || payload.phone !== undefined` → mensagem "informe ao menos um campo para atualizar".
- **Rationale**: Padrão exato do `UpdateServiceSchema` em `app/api/services/[id]/route.ts`. Evita UPDATEs vazios sem sentido.
- **Alternatives considered**: Validar no handler — menos elegante; Zod já tem o mecanismo.

## Decision 5: Verificação de e-mail duplicado excluindo o próprio funcionário

- **Decision**: SELECT em `employees` onde `salon_id = X AND email = Y AND public_id != employeeId AND deleted_at IS NULL`.
- **Rationale**: Permite ao admin "salvar" o formulário sem mudar o e-mail (cenário idempotente). Padrão já coberto no `customers/[id]/route.ts` PUT: exclui o próprio registro da checagem.
- **Alternatives considered**: Não excluir o próprio — causaria falso 409 se o e-mail não mudar.

## Decision 6: Hook `useUpdateEmployee` e tipos

- **Decision**: Criar `features/employees/hooks/use-update-employee.ts` e tipos `UpdateEmployeePayload`, `UpdatedEmployee` em `features/employees/types.ts`. Invalidar `["employees"]` no `onSuccess`.
- **Rationale**: Padrão de `useUpdateCustomer` com adaptação para o módulo employees. Input: `{ id: number; payload: UpdateEmployeePayload }`.
- **Alternatives considered**: Nenhum.

## Decision 7: UI — Dialog de edição

- **Decision**: Criar `features/employees/components/edit-employee-dialog.tsx` espelhando `edit-customer-dialog.tsx`. Campos editáveis: nome, e-mail, telefone (sem `user_id`). Integrado ao `employees-list.tsx`.
- **Rationale**: `user_id` é imutável após o cadastro (Assumption da spec). O dialog de edição não expõe esse campo. Lumy Design System aplicado: Plum-600 para ações, shadcn Dialog + react-hook-form + Zod.
- **Alternatives considered**: Página de detalhe separada — desnecessário para campos simples; dialog é o padrão.
