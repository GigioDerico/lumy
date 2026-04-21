# Research: Listar Serviços

**Branch**: `014-list-services` | **Date**: 2026-04-21

## Decision 1: Estratégia de consulta paginada

- **Decision**: Usar RPC Supabase (`get_services_list`) para retornar `{ services, total_count }` em uma única chamada lógica.
- **Rationale**: O endpoint precisa combinar filtros (`category_id`, `search`), ordenação e contagem total para paginação. RPC reduz duplicação de lógica e mantém o mesmo critério entre lista e total.
- **Alternatives considered**: Query builder com duas consultas separadas (list + count) — mais sujeito a divergência de filtros e mais verboso.

## Decision 2: Campos funcionais ausentes na tabela `services`

- **Decision**: Adicionar migration para incluir os campos `description`, `commission_rate` e `active` na tabela `public.services`.
- **Rationale**: Esses campos são obrigatórios no contrato funcional da Função #16 e não existem no schema atual.
- **Alternatives considered**: Calcular valores em camada de aplicação sem persistência — não atende ao contrato nem permite consistência de dados.

## Decision 3: Identificador da API como inteiro sem quebrar schema legado

- **Decision**: Manter `services.id` (uuid) como identificador interno e introduzir `services.public_id` inteiro para expor no contrato da API (`id` numérico).
- **Rationale**: O contrato exige `id` inteiro, mas o domínio atual já referencia `services.id` em FKs e funções.
- **Alternatives considered**: Migrar PK para inteiro — alto risco de regressão e custo desproporcional.

## Decision 4: Representação de preço e comissão no retorno

- **Decision**: Manter armazenamento de `price` em centavos (inteiro) e converter para formato decimal apenas na resposta da API; `commission_rate` permanece valor percentual decimal.
- **Rationale**: Preserva a regra de qualidade para dinheiro em centavos e mantém compatibilidade com o formato de resposta esperado.
- **Alternatives considered**: Persistir `price` em decimal no banco — conflita com padrão já adotado no projeto.

## Decision 5: Segurança e isolamento multi-tenant

- **Decision**: Exigir JWT válido e filtrar listagem por `salon_id` do usuário autenticado.
- **Rationale**: Requisito clarificado da feature exige que cada salão visualize apenas seu próprio catálogo.
- **Alternatives considered**: Endpoint público sem autenticação — viola isolamento de dados por tenant.

## Decision 6: Escopo da listagem padrão

- **Decision**: Retornar somente serviços ativos (`active = true`) e não excluídos (`deleted_at IS NULL`) por padrão.
- **Rationale**: Alinha com o comportamento esperado do catálogo operacional.
- **Alternatives considered**: Incluir inativos por padrão — gera ruído para os fluxos principais (agenda/atendimento).

## Decision 7: Limite máximo de paginação

- **Decision**: Validar `limit` com máximo de 100 via Zod no Route Handler.
- **Rationale**: Controle de carga e requisito funcional explícito.
- **Alternatives considered**: Sem teto de paginação — maior risco de consultas pesadas.
