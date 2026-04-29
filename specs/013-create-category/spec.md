# Feature Specification: Criar Categoria

**Feature Branch**: `013-create-category`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: Função #15 — POST /api/categories

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cadastrar Nova Categoria de Serviços (Priority: P1)

O administrador do salão precisa adicionar novas categorias ao catálogo para organizar os serviços oferecidos. Uma categoria é um agrupamento lógico (ex.: "Cabelo", "Unhas", "Estética") que facilita a navegação e filtragem dos serviços. Somente administradores podem criar categorias — recepcionistas não têm essa permissão.

**Why this priority**: Sem categorias cadastradas, não é possível organizar os serviços do salão. Criar categoria é o pré-requisito para o cadastro de serviços.

**Independent Test**: Um administrador autenticado consegue criar uma categoria com nome válido e recebe o registro criado com id, nome e data de criação; a categoria passa a aparecer na listagem de categorias.

**Acceptance Scenarios**:

1. **Given** que o administrador está autenticado, **When** ele envia um nome de categoria válido, **Then** o sistema cria a categoria e retorna o registro criado com id, nome e data de criação.
2. **Given** que já existe uma categoria com o mesmo nome, **When** o administrador tenta criar outra com o mesmo nome, **Then** o sistema rejeita a operação com erro de duplicata.
3. **Given** que o administrador envia um nome em branco ou ausente, **When** a requisição é processada, **Then** o sistema rejeita com erro de validação.
4. **Given** que um usuário com perfil de recepcionista tenta criar uma categoria, **When** a requisição é processada, **Then** o sistema rejeita com erro de permissão.
5. **Given** que o usuário não está autenticado, **When** tenta criar uma categoria, **Then** o sistema retorna erro de não autorizado.

---

### Edge Cases

- Nome com apenas espaços em branco → rejeitado como inválido (equivalente a nome vazio após trim).
- Nome muito longo (> 100 caracteres) → rejeitado com erro de validação.
- Nome com caracteres especiais válidos (ex.: "Sobrancelha & Design") → aceito normalmente.
- Dois admins criando a mesma categoria simultaneamente → apenas uma criação bem-sucedida; a segunda recebe erro de duplicata.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Somente usuários com perfil de administrador podem criar categorias; outros perfis recebem erro de permissão.
- **FR-002**: O sistema DEVE exigir um nome de categoria não vazio (após remoção de espaços nas extremidades).
- **FR-003**: O nome da categoria DEVE ser único no catálogo global; tentativa de duplicar retorna erro de conflito.
- **FR-004**: O nome da categoria DEVE ter no máximo 100 caracteres.
- **FR-005**: Após criação bem-sucedida, o sistema DEVE retornar o registro completo da categoria criada (id, nome, data de criação) com status 201.
- **FR-006**: A categoria criada DEVE aparecer imediatamente na listagem de categorias.

### Key Entities

- **Categoria**: Agrupamento lógico de serviços. Campos retornados na criação: identificador único (inteiro), nome (texto único), data de criação (UTC).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O administrador consegue criar uma categoria em menos de 2 segundos em condições normais.
- **SC-002**: 100% das tentativas com nome duplicado são rejeitadas com feedback claro.
- **SC-003**: 100% das tentativas de criação por não-administradores são bloqueadas.
- **SC-004**: A nova categoria aparece na listagem imediatamente após criação, sem necessidade de atualização manual.

## Assumptions

- Categorias são globais (não vinculadas a um salão específico) — o mesmo catálogo de categorias serve a todos os salões.
- Administradores de qualquer salão podem criar categorias (catálogo compartilhado).
- Não há limite máximo de categorias no sistema para o MVP.
- O nome da categoria é case-insensitive para fins de unicidade ("Cabelo" e "CABELO" são considerados duplicatas).
- A resposta não inclui `service_count` (campo calculado presente apenas na listagem).
