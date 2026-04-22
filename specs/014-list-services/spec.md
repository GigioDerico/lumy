# Feature Specification: Listar Serviços

**Feature Branch**: `014-list-services`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: Função #16 — GET /api/services

## Clarifications

### Session 2026-04-21

- Q: A listagem de serviços deve ser isolada por salão (multi-tenant) ou global? → A: JWT obrigatório e retorno apenas de serviços do salão do usuário autenticado.
- Q: Quais roles têm permissão para GET /api/services? → A: Todos os perfis autenticados do salão podem listar serviços.
- Q: A listagem padrão deve incluir serviços inativos? → A: Retornar apenas serviços ativos (`active = true`).
- Q: Qual tipo de `id` deve ser oficial na resposta de GET /api/services? → A: `id` do serviço é inteiro.
- Q: Qual deve ser o `limit` máximo permitido no endpoint? → A: `limit` máximo de 100.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar Catálogo de Serviços com Paginação (Priority: P1)

A recepcionista, administrador ou consumidor da API precisa consultar o catálogo de serviços disponíveis com retorno paginado, podendo filtrar por categoria e pesquisar por texto para encontrar rapidamente o serviço desejado.

**Why this priority**: A listagem de serviços é base para agenda, atendimento e venda. Sem essa consulta, não é possível selecionar serviços de forma confiável nos fluxos principais.

**Independent Test**: Uma chamada à listagem com parâmetros padrão retorna paginação válida (`page`, `limit`, `total`, `pages`) e coleção de serviços com dados completos, incluindo categoria quando existir.

**Acceptance Scenarios**:

1. **Given** que existem serviços não excluídos cadastrados, **When** a listagem é solicitada sem filtros, **Then** o sistema retorna serviços em ordem de criação mais recente primeiro, com paginação padrão.
2. **Given** que o usuário informa um `category_id`, **When** a listagem é solicitada, **Then** o sistema retorna apenas serviços da categoria informada.
3. **Given** que o usuário informa um termo em `search`, **When** a listagem é solicitada, **Then** o sistema retorna serviços cujo nome ou descrição contenham o termo de busca.
4. **Given** que a requisição informa `page` e `limit`, **When** a listagem é solicitada, **Then** o sistema retorna somente os itens da janela paginada correspondente e os metadados de paginação corretos.
5. **Given** que não há autenticação na requisição, **When** a listagem é solicitada, **Then** o sistema retorna erro de não autorizado.
6. **Given** que o usuário está autenticado em um salão, **When** a listagem é solicitada, **Then** o sistema retorna apenas serviços pertencentes ao salão do usuário.
7. **Given** que um serviço está inativo, **When** a listagem padrão é solicitada, **Then** o serviço não aparece no resultado.
8. **Given** que o usuário informa `limit` maior que 100, **When** a listagem é solicitada, **Then** o sistema retorna erro de validação.

---

### Edge Cases

- Quando `search` é vazio ou ausente: o sistema considera a listagem sem filtro textual.
- Quando `page` ultrapassa o total de páginas: o sistema retorna coleção vazia com metadados coerentes.
- Quando não existem serviços compatíveis com os filtros: o sistema retorna `services: []` sem erro.
- Quando um serviço não possui categoria associada: o serviço ainda aparece, com categoria nula.
- Quando um serviço está marcado como excluído logicamente: ele não aparece na listagem.
- Quando o usuário não envia JWT válido: a requisição é rejeitada por falta de autenticação.
- Quando um serviço está `active = false`: ele não aparece na listagem padrão.
- Quando `limit` excede 100: a requisição é rejeitada por validação.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE listar apenas serviços não excluídos logicamente e ativos.
- **FR-002**: O sistema DEVE aceitar os parâmetros opcionais `category_id`, `search`, `page` e `limit`.
- **FR-003**: O sistema DEVE usar `page = 1` e `limit = 20` como padrão quando os parâmetros não forem informados.
- **FR-013**: O sistema DEVE rejeitar requisições com `limit` maior que 100.
- **FR-004**: O sistema DEVE aplicar filtro por categoria quando `category_id` for informado.
- **FR-005**: O sistema DEVE aplicar busca textual por nome e descrição quando `search` for informado.
- **FR-006**: O sistema DEVE retornar os resultados ordenados por data de criação em ordem decrescente.
- **FR-007**: O sistema DEVE retornar metadados de paginação com `page`, `limit`, `total` e `pages`.
- **FR-008**: O sistema DEVE retornar, para cada serviço: `id` (inteiro), `name`, `description`, `price`, `duration_minutes`, `commission_rate`, `active`, `created_at` e dados da categoria (`id` inteiro, `name`) quando existir.
- **FR-009**: O sistema DEVE exigir JWT válido para acesso ao endpoint.
- **FR-010**: O sistema DEVE retornar apenas serviços do salão do usuário autenticado (isolamento multi-tenant).
- **FR-011**: O sistema DEVE permitir a listagem para qualquer perfil autenticado do salão.
- **FR-012**: O sistema DEVE considerar a dependência da função de categorias existente para enriquecimento dos dados de categoria no retorno.

### Key Entities

- **Serviço**: Item do catálogo com nome, descrição, preço, duração, taxa de comissão, status ativo e data de criação.
- **Categoria de Serviço**: Classificação opcional associada ao serviço, contendo identificador e nome.
- **Resposta de Paginação**: Estrutura de retorno com metadados de página e lista de serviços filtrados.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A listagem de serviços responde em menos de 1 segundo para catálogos com até 500 serviços.
- **SC-002**: 100% dos resultados retornados respeitam os filtros de `category_id` e `search` quando informados.
- **SC-003**: 100% das respostas incluem metadados de paginação consistentes com a coleção retornada.
- **SC-004**: 100% dos serviços excluídos logicamente ficam fora dos resultados.
- **SC-005**: 100% das requisições sem JWT válido são bloqueadas.
- **SC-006**: 100% dos serviços retornados pertencem ao mesmo salão do usuário autenticado.
- **SC-007**: 100% dos serviços inativos ficam fora da listagem padrão.
- **SC-008**: 100% das requisições com `limit > 100` são rejeitadas com erro de validação.

## Assumptions

- O identificador de serviço e de categoria segue o formato numérico demonstrado no contrato da função.
- A exclusão lógica dos serviços é controlada por `deleted_at`, e apenas registros não excluídos entram no resultado.
- O campo `category_id` é opcional no serviço; por isso a categoria pode vir ausente.
- A dependência da Função #14 (categorias) já está disponível e consistente para compor o retorno.
- O endpoint é autenticado e escopado por salão; requisições sem JWT válido não são processadas.
- Todos os perfis autenticados do salão podem consultar o catálogo de serviços.
- A listagem padrão considera somente serviços ativos.
- O `limit` máximo aceito no endpoint é 100.
