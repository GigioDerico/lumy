# Research: Atualizar Serviço

**Branch**: `016-update-service` | **Date**: 2026-04-21

## Decision 1: Implementar em rota dinâmica dedicada

- **Decision**: Criar `app/api/services/[id]/route.ts` com `export async function PUT()`.
- **Rationale**: O App Router exige segmento dinâmico para capturar o parâmetro de path, e o endpoint de coleção existente (`app/api/services/route.ts`) deve continuar responsável apenas por `GET`/`POST`.
- **Alternatives considered**: Reutilizar `app/api/services/route.ts` com `id` em query param — rejeitado por não seguir o contrato REST da função.

## Decision 2: Usar `public_id` inteiro como identificador do path

- **Decision**: Tratar `:id` como `public_id` inteiro positivo, não como UUID interno da tabela `services`.
- **Rationale**: As APIs existentes de serviços já expõem `id` público inteiro na listagem e criação; manter o mesmo identificador evita incompatibilidade entre operações e não expõe o UUID interno.
- **Alternatives considered**: Usar `uuid` interno no path — rejeitado por quebrar consistência com os contratos existentes de serviços.

## Decision 3: Escopo de atualização parcial limitado ao contrato da função

- **Decision**: O endpoint aceitará atualização parcial apenas de `price`, `commission_rate` e `active`, exigindo pelo menos um desses campos no body.
- **Rationale**: Esses são os campos explicitados no request/response da Função #18 e atendem ao caso operacional de ajuste comercial sem ampliar escopo para renomeação, categoria ou duração.
- **Alternatives considered**: Permitir atualização completa de todos os campos do serviço — rejeitado por extrapolar o contrato funcional atual.

## Decision 4: Adicionar `updated_at` na tabela `services`

- **Decision**: Criar a migration `020_update_services_add_updated_at.sql` para adicionar `updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())` e trigger de auto-update.
- **Rationale**: A tabela `public.services` ainda não possui `updated_at`, mas a resposta do endpoint exige esse campo com o timestamp real da alteração.
- **Alternatives considered**: Definir `updated_at` manualmente no código da aplicação — rejeitado por ser frágil e não cobrir mutações futuras fora desse endpoint.

## Decision 5: Mapear conflito de reativação para `409 duplicate_name`

- **Decision**: Ao atualizar `active` para `true`, mapear violação do índice único parcial (`services_salon_name_active_unique_idx`) para `409 { error: "duplicate_name" }`.
- **Rationale**: O banco já garante unicidade de nome para serviços ativos/não removidos por salão; reativar um serviço pode disparar esse conflito e a API precisa responder com semântica clara.
- **Alternatives considered**: Ignorar o conflito e deixar retornar 500 — rejeitado por mascarar regra de negócio já existente.

## Decision 6: Reusar padrão de autenticação e autorização de services

- **Decision**: Validar sessão via `createServerClient().auth.getUser()`, buscar perfil em `profiles` via `createServiceRoleClient()` e exigir `role = admin` com perfil ativo.
- **Rationale**: Mantém consistência com `POST /api/services` e demais rotas protegidas do projeto.
- **Alternatives considered**: Confiar apenas em controle no cliente — rejeitado por não proteger a API.

## Decision 7: Converter preço entre decimal da API e centavos no banco

- **Decision**: Receber `price` como decimal na API, validar `> 0`, converter para centavos antes do UPDATE e devolver decimal na resposta.
- **Rationale**: Mantém aderência à constitution para valores monetários e consistência com o fluxo de criação/listagem de serviços.
- **Alternatives considered**: Persistir decimal diretamente no banco — rejeitado por risco de precisão.
