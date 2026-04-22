# Research: Deletar Serviço

**Branch**: `017-delete-service` | **Date**: 2026-04-22

## Decision 1: Identificador do serviço na API — UUID ou integer?

- **Decision**: Usar `public_id` (integer) como identificador na rota `/api/services/:id`, validado com `z.coerce.number().int().min(1)`.
- **Rationale**: O arquivo existente `app/api/services/[id]/route.ts` (PUT) já usa `ParamsSchema = z.object({ id: z.coerce.number().int().min(1) })` e filtra por `.eq("public_id", serviceId)`. A spec menciona UUID mas a implementação real do projeto adotou integer via coluna `public_id` na tabela `services`. Manter consistência é crítico.
- **Alternatives considered**: UUID — a tabela tem UUID como PK interno mas o `public_id` integer é o identificador público da API neste projeto.

## Decision 2: Localização do handler DELETE

- **Decision**: Adicionar `export async function DELETE()` ao arquivo existente `app/api/services/[id]/route.ts` (junto com o PUT).
- **Rationale**: Padrão Next.js App Router — GET, PUT e DELETE no mesmo Route Handler dinâmico. Já seguido por `app/api/customers/[id]/route.ts` (GET + PUT + DELETE) e `app/api/services/[id]/route.ts` (PUT existente).
- **Alternatives considered**: Novo arquivo — desnecessário, violaria o padrão REST do projeto.

## Decision 3: Soft delete via UPDATE ou SELECT + UPDATE?

- **Decision**: UPDATE direto com filtro `public_id + salon_id + deleted_at IS NULL`; checar rows afetadas via `.select("id")` e verificar `data.length === 0` → 404.
- **Rationale**: Mesmo padrão do DELETE de clientes em `app/api/customers/[id]/route.ts`. Operação atômica sem race condition.
- **Alternatives considered**: SELECT antes do UPDATE — desnecessário e sujeito a race condition.

## Decision 4: Autenticação e autorização

- **Decision**: Usar `createServerClient` (auth) + `createServiceRoleClient` (profile lookup) + verificar `profile.role !== "admin"` e `profile.is_active`.
- **Rationale**: Padrão exato do PUT existente em `app/api/services/[id]/route.ts` — incluindo verificação de `is_active` no perfil.
- **Alternatives considered**: Nenhum — padrão estabelecido.

## Decision 5: Hook e tipos no módulo services

- **Decision**: Adicionar hook `useDeleteService` em `features/services/hooks/use-delete-service.ts`; invalidar `["services"]` no `onSuccess`.
- **Rationale**: Módulo `features/services/` já existe com hooks análogos. Seguir o padrão de `useDeleteCustomer`.
- **Alternatives considered**: Nenhum.
