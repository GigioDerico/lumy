# Research: Criar Serviço

**Branch**: `015-create-service` | **Date**: 2026-04-21

## Decision 1: Implementação no Route Handler existente de serviços

- **Decision**: Adicionar `POST` no arquivo já existente `app/api/services/route.ts` (onde já existe `GET`).
- **Rationale**: Mantém convenção do App Router para múltiplos verbos no mesmo path e preserva contrato externo `POST /api/services`.
- **Alternatives considered**: Server Action para criação — rejeitada por não expor endpoint REST explícito exigido pela função.

## Decision 2: Autorização admin-only via perfil do usuário

- **Decision**: Validar sessão JWT com `createServerClient().auth.getUser()`, buscar perfil em `profiles` via `service role` e exigir `role = admin` com perfil ativo.
- **Rationale**: Padrão já usado nas rotas protegidas do projeto e alinhado ao requisito de autenticação/permite somente admin.
- **Alternatives considered**: Restrição apenas em camada cliente — insegura e insuficiente para API pública autenticada.

## Decision 3: Regra de duplicidade garantida no banco

- **Decision**: Criar migration com índice único parcial por salão para serviços ativos e não removidos: `UNIQUE (salon_id, LOWER(name)) WHERE deleted_at IS NULL AND active = true`.
- **Rationale**: Evita race conditions e garante consistência independentemente da origem da escrita.
- **Alternatives considered**: Verificação apenas por SELECT antes do INSERT — suscetível a concorrência.

## Decision 4: Persistência monetária e validação de precisão

- **Decision**: Receber `price` em decimal na API (até 2 casas), validar `> 0`, converter para centavos (`integer`) antes do INSERT e devolver decimal na resposta.
- **Rationale**: Mantém padrão da constitution para dinheiro em centavos e compatibilidade com o contrato da função.
- **Alternatives considered**: Armazenar `price` em decimal/float no banco — rejeitado por risco de precisão.

## Decision 5: Validação de categoria global ativa

- **Decision**: Quando `category_id` for informado, exigir existência em `public.categories` com `deleted_at IS NULL`.
- **Rationale**: Clarificação da spec define catálogo de categorias global e ativo, sem escopo por salão.
- **Alternatives considered**: Não validar categoria — geraria referências inválidas e inconsistência de dados.

## Decision 6: Estratégia de resposta de erro para conflito de nome

- **Decision**: Retornar `409` com erro semântico de duplicidade (`duplicate_name`) quando houver conflito de unicidade.
- **Rationale**: Distinção clara entre conflito de estado e erro de validação de payload.
- **Alternatives considered**: Retornar 400/422 — perde semântica de conflito concorrente/de unicidade.

## Decision 7: Campo `active` no create

- **Decision**: Aceitar `active` explícito como booleano; quando ausente, aplicar padrão `true`.
- **Rationale**: Suporta cadastro de serviços inativos de forma intencional sem quebrar comportamento padrão do catálogo.
- **Alternatives considered**: Forçar sempre `active=true` — reduz flexibilidade operacional sem ganho técnico relevante.
