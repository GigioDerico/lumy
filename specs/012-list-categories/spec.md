# Feature Specification: Listar Categorias

**Feature Branch**: `012-list-categories`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: Função #14 — GET /api/categories

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar Categorias de Serviços Disponíveis (Priority: P1)

Qualquer usuário do sistema (recepcionista, administrador ou sistema externo) precisa obter a lista de categorias de serviços cadastradas no salão para exibi-las em filtros, seletores ou telas de navegação. Cada categoria informa quantos serviços ativos ela contém, permitindo ao usuário avaliar a relevância de cada categoria antes de explorá-la.

**Why this priority**: É um pré-requisito para qualquer fluxo de seleção de serviço — sem categorias, não é possível filtrar ou exibir serviços de forma organizada.

**Independent Test**: Acessar a listagem de categorias retorna uma coleção ordenada de categorias ativas com suas contagens de serviços; a resposta é válida sem necessidade de autenticação.

**Acceptance Scenarios**:

1. **Given** que existem categorias ativas no salão, **When** o usuário solicita a lista de categorias, **Then** o sistema retorna todas as categorias não excluídas, ordenadas alfabeticamente pelo nome, cada uma com seu total de serviços ativos.
2. **Given** que uma categoria existe mas não possui nenhum serviço ativo, **When** o usuário solicita a lista, **Then** a categoria aparece na listagem com `service_count` igual a zero.
3. **Given** que não há nenhuma categoria cadastrada, **When** o usuário solicita a lista, **Then** o sistema retorna uma coleção vazia sem erro.
4. **Given** que uma categoria está marcada como excluída, **When** o usuário solicita a lista, **Then** essa categoria não aparece no resultado.

---

### Edge Cases

- O que acontece quando uma categoria possui apenas serviços excluídos? → Aparece na listagem com `service_count = 0`.
- O que acontece quando a requisição é feita sem autenticação? → Retorna normalmente, pois autenticação é opcional neste endpoint.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE retornar todas as categorias ativas (não excluídas) do catálogo do salão.
- **FR-002**: O sistema DEVE incluir para cada categoria o total de serviços ativos (não excluídos) vinculados a ela.
- **FR-003**: O sistema DEVE ordenar a listagem de categorias em ordem alfabética crescente pelo nome.
- **FR-004**: O sistema DEVE retornar uma coleção vazia quando não houver categorias cadastradas, sem erro.
- **FR-005**: O sistema DEVE aceitar requisições sem autenticação, pois este endpoint é público dentro do contexto do salão.
- **FR-006**: O sistema DEVE incluir na resposta: identificador único, nome, contagem de serviços ativos e data de criação de cada categoria.

### Key Entities

- **Categoria**: Agrupamento lógico de serviços (ex.: Cabelo, Unhas, Estética). Possui nome único no salão e pode ser excluída logicamente via `deleted_at`.
- **Serviço**: Item do catálogo vinculado a uma categoria. Também possui exclusão lógica via `deleted_at`. A contagem de serviços por categoria considera apenas os serviços não excluídos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A listagem de categorias é exibida em menos de 1 segundo em condições normais de uso.
- **SC-002**: 100% das categorias ativas são retornadas, sem omissões ou duplicatas.
- **SC-003**: A contagem de serviços por categoria é sempre precisa — reflete apenas serviços não excluídos no momento da consulta.
- **SC-004**: O endpoint responde corretamente sem autenticação, sem erros de autorização.

## Assumptions

- Autenticação é opcional: o endpoint é acessível sem sessão ativa, pois as categorias são dados de catálogo público do salão.
- Categorias são globais ao salão — não há segmentação por usuário ou por perfil.
- A ordenação alfabética é suficiente; paginação não é necessária dado o volume esperado de categorias (< 100 por salão).
- Serviços excluídos (`deleted_at IS NOT NULL`) não contam para `service_count`, mas não removem a categoria da listagem.
- Não existe cache especial; dados frescos são esperados a cada requisição.
