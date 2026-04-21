# Research: Criar Categoria

**Branch**: `013-create-category` | **Date**: 2026-04-21

## Decision 1: Route Handler — novo arquivo ou adicionar ao existente?

- **Decision**: Adicionar handler POST ao arquivo existente `app/api/categories/route.ts` (criado na feature #12).
- **Rationale**: Next.js App Router agrupa GET e POST no mesmo Route Handler para o mesmo path. Já existe o GET de categorias neste arquivo — adicionar POST mantém o padrão do projeto (ver `app/api/customers/[id]/route.ts` com GET + PUT + DELETE).
- **Alternatives considered**: Novo arquivo separado — violaria a convenção REST de agregar verbos HTTP no mesmo Route Handler.

## Decision 2: Unicidade case-insensitive — migration ou application layer?

- **Decision**: Nova migration `016_add_categories_name_ci_unique.sql` que remove o UNIQUE constraint existente (case-sensitive) e adiciona índice único funcional em `LOWER(name)`.
- **Rationale**: A spec define unicidade case-insensitive como requisito. Garantir isso no banco é mais seguro que na aplicação (race conditions, acessos diretos ao banco). A migration 015 já foi aplicada com UNIQUE case-sensitive — precisamos corrigir isso.
- **Alternatives considered**: Normalização no application layer (forçar title case antes do INSERT) — mais frágil, não protege contra inserções diretas no banco.

## Decision 3: Validação do nome

- **Decision**: Zod schema: `name: z.string().trim().min(1, "nome obrigatório").max(100, "nome muito longo")`.
- **Rationale**: Consistente com os outros schemas Zod do projeto (`UpdateCustomerSchema`, `ParamsSchema`). Trim automático resolve nomes com espaços nas extremidades.
- **Alternatives considered**: Validação manual — proibido pela constitution (formulários usam zod).

## Decision 4: Tratamento de duplicata

- **Decision**: Capturar o erro PostgreSQL de violação de constraint única (código `23505`) e retornar 409 `{ error: "duplicate_name" }`.
- **Rationale**: Supabase JS client expõe `error.code` do PostgreSQL. O padrão já usado no projeto para duplicatas de e-mail em clientes retorna 409.
- **Alternatives considered**: Verificar existência antes do INSERT (SELECT + INSERT) — sujeito a race condition; a abordagem com captura de erro é atômica.

## Decision 5: Autenticação e autorização

- **Decision**: Usar `createServerClient` (auth) + `createServiceRoleClient` (profile lookup) + verificar `profile.role === "admin"`.
- **Rationale**: Padrão exato de todos os outros Route Handlers do projeto que requerem role admin (ver DELETE em `app/api/customers/[id]/route.ts`).
- **Alternatives considered**: Verificar via RLS — não aplicável pois categories não tem salon_id.

## Decision 6: Hook e tipos no módulo services

- **Decision**: Adicionar `CreatedCategory`, `CreateCategoryPayload` em `features/services/types.ts` e hook `useCreateCategory` em `features/services/hooks/use-create-category.ts`.
- **Rationale**: Módulo `features/services/` já existe (criado na feature #12). Seguir o padrão de hooks do projeto (`useCreateCustomer`, `useUpdateCustomer`).
- **Alternatives considered**: Nenhum — padrão estabelecido no projeto.
