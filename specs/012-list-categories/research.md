# Research: Listar Categorias

**Branch**: `012-list-categories` | **Date**: 2026-04-21

## Decision 1: Categorias são globais ou por salão?

- **Decision**: Categorias são uma tabela de referência global (sem `salon_id`).
- **Rationale**: Categorias como "Cabelo", "Unhas" e "Estética" são taxonomias universais do domínio de beleza, não dados operacionais de um salão específico. O SQL da spec não aplica filtro de `salon_id` nas categorias. A constitution exige `salon_id` apenas em "tabelas transacionais" — categorias são lookup/reference data, não transacional.
- **Alternatives considered**: Categorias por salão (permitiria customização) — rejeitado porque aumenta complexidade sem benefício claro para o MVP e contradiz o SQL especificado.

## Decision 2: service_count — global ou por salão?

- **Decision**: `service_count` conta os serviços de todos os salões que usam a categoria (total global).
- **Rationale**: Como o endpoint não exige autenticação, não há como identificar o salão. O `service_count` global serve como indicador de "relevância" da categoria no sistema. A feature de Listar Serviços (com filtro por categoria) já terá o contexto de `salon_id`.
- **Alternatives considered**: Exigir auth e filtrar por `salon_id` — rejeitado pois contradiz "JWT opcional" na spec.

## Decision 3: Tipo do PK de categories

- **Decision**: `integer GENERATED ALWAYS AS IDENTITY` (serial/auto-increment).
- **Rationale**: A response da spec usa `id: 1, 2` (inteiros). Categorias são dados de catálogo com volume pequeno (<100 entradas); integer PK é adequado e alinhado com o exemplo do contrato.
- **Alternatives considered**: UUID — desnecessário para tabelas de referência de baixa cardinalidade.

## Decision 4: Migration strategy

- **Decision**: Uma única migration `015_create_categories.sql` cria a tabela + adiciona `category_id` (nullable) na tabela `services`.
- **Rationale**: As duas alterações são interdependentes (FK de services → categories). `category_id` nullable em services para não quebrar serviços existentes.
- **Alternatives considered**: Duas migrations separadas — desnecessário, aumenta overhead sem benefício.

## Decision 5: RLS em tabela global

- **Decision**: Habilitar RLS em `categories` com policy `SELECT` permissiva para todos (`true`).
- **Rationale**: A constitution exige RLS em toda tabela. Como categories é leitura pública, a policy permissiva é correta. Sem políticas de INSERT/UPDATE/DELETE para usuários anônimos.
- **Alternatives considered**: Sem RLS (tabela pública) — viola a constitution.

## Decision 6: Feature module

- **Decision**: Criar `features/services/` como novo módulo.
- **Rationale**: A spec define o módulo como "Services". Categorias são o ponto de entrada desse módulo. Futuros endpoints de serviços (listar, criar, editar) viverão no mesmo módulo.
- **Alternatives considered**: Adicionar em `features/customers/` — incorreto, módulos diferentes.
