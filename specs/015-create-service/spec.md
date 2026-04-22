# Feature Specification: Criar Serviço

**Feature Branch**: `015-create-service`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: Função #17 — POST /api/services

## Clarifications

### Session 2026-04-21

- Q: Como tratar nome de serviço duplicado no mesmo salão? → A: Bloquear duplicado por salão apenas para serviços ativos/não removidos (case-insensitive).
- Q: Qual regra oficial para validar `category_id` no `POST /api/services`? → A: `category_id` deve existir no catálogo global de categorias ativas/não removidas.
- Q: No `POST /api/services`, `active=false` deve ser aceito? → A: Aceitar `active` true/false; quando ausente, usar padrão true.
- Q: Qual precisão deve ser aceita para `price` no cadastro? → A: Aceitar apenas até 2 casas decimais e rejeitar acima disso.
- Q: Quando houver duplicidade de nome, qual resposta deve ser padrão? → A: Retornar 409 (`conflict`/`duplicate_name`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cadastrar Serviço no Catálogo (Priority: P1)

Como administrador autenticado do salão, preciso cadastrar um novo serviço no catálogo com nome, preço, duração, comissão e categoria para disponibilizar esse serviço nos fluxos operacionais.

**Why this priority**: Sem o cadastro de serviços não é possível ampliar o catálogo, organizar atendimento e operar agenda/vendas com novos procedimentos.

**Independent Test**: Com JWT de admin válido, enviar uma requisição de criação com dados válidos deve retornar 201 com o serviço criado, incluindo identificador numérico e data de criação.

**Acceptance Scenarios**:

1. **Given** que o usuário é admin autenticado e informa payload válido, **When** solicita criação do serviço, **Then** o sistema cria o registro e retorna 201 com os dados do serviço criado.
2. **Given** que a requisição não possui JWT válido, **When** tenta criar serviço, **Then** o sistema bloqueia a ação com erro de não autorizado.
3. **Given** que o usuário autenticado não é admin, **When** tenta criar serviço, **Then** o sistema bloqueia a ação com erro de permissão.
4. **Given** que o payload possui campos inválidos (`name`, `price`, `duration_minutes`, `commission_rate`), **When** tenta criar serviço, **Then** o sistema rejeita a requisição com erro de validação.
5. **Given** que `category_id` é informado mas não existe no catálogo global ativo/não removido, **When** tenta criar serviço, **Then** o sistema rejeita a criação com erro de validação de categoria.
6. **Given** que o serviço é criado com sucesso, **When** o admin consulta o catálogo do próprio salão, **Then** o novo serviço aparece com os valores cadastrados e status ativo conforme informado.
7. **Given** que já existe serviço ativo com o mesmo nome no mesmo salão, **When** o admin tenta cadastrar novo serviço com o mesmo nome, **Then** o sistema rejeita a criação por duplicidade com erro de conflito.
8. **Given** que o admin informa `active=false`, **When** solicita criação do serviço, **Then** o sistema cria o serviço como inativo.

### Edge Cases

- Requisição com `name` contendo apenas espaços deve ser rejeitada por validação.
- Requisição com `price` igual a zero ou negativo deve ser rejeitada.
- Requisição com `price` contendo mais de 2 casas decimais deve ser rejeitada.
- Requisição com `duration_minutes` igual a zero ou negativo deve ser rejeitada.
- Requisição com `commission_rate` abaixo de 0 ou acima de 100 deve ser rejeitada.
- Requisição com `category_id` removido logicamente não deve permitir vínculo do serviço.
- Requisição com `active` ausente deve assumir valor padrão de ativo.
- Requisição com `active` informado como valor não booleano deve ser rejeitada.
- Requisição com nome repetido (ignorando maiúsculas/minúsculas) para serviço ativo no mesmo salão deve ser rejeitada.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE permitir criação de serviço apenas para usuários autenticados com perfil de administrador.
- **FR-002**: O sistema DEVE bloquear requisições sem JWT válido com erro de não autorizado.
- **FR-003**: O sistema DEVE bloquear requisições de usuários autenticados sem permissão de admin com erro de permissão.
- **FR-004**: O sistema DEVE validar `name` com tamanho entre 1 e 255 caracteres úteis.
- **FR-005**: O sistema DEVE validar `price` como valor maior que zero e com no máximo 2 casas decimais.
- **FR-006**: O sistema DEVE validar `duration_minutes` como valor maior que zero.
- **FR-007**: O sistema DEVE validar `commission_rate` no intervalo de 0 a 100.
- **FR-008**: O sistema DEVE validar a categoria quando `category_id` for informado, aceitando apenas categorias existentes no catálogo global ativo e não removido.
- **FR-009**: O sistema DEVE criar o serviço vinculado ao salão do administrador autenticado.
- **FR-010**: O sistema DEVE permitir `category_id` ausente, criando serviço sem categoria quando não informado.
- **FR-011**: O sistema DEVE aceitar `active` explícito como `true` ou `false`.
- **FR-012**: O sistema DEVE considerar `active = true` por padrão quando esse campo não for enviado.
- **FR-013**: O sistema DEVE retornar resposta de sucesso com status 201 e os campos `id` (inteiro), `name`, `description`, `price`, `duration_minutes`, `commission_rate`, `category_id`, `active` e `created_at`.
- **FR-014**: O sistema DEVE manter compatibilidade com as dependências funcionais já existentes para autenticação/perfis (Funções #1-5) e categorias (Função #14).
- **FR-015**: O sistema DEVE impedir cadastro de novo serviço quando já existir, no mesmo salão, serviço ativo e não removido com o mesmo `name`, ignorando diferenças de maiúsculas/minúsculas.
- **FR-016**: O sistema DEVE responder com status 409 e erro de duplicidade quando houver conflito de nome conforme regra de unicidade do salão.

### Key Entities *(include if feature involves data)*

- **Serviço**: Item do catálogo com nome, descrição opcional, preço, duração, comissão, status ativo/inativo e referência opcional de categoria.
- **Categoria de Serviço**: Classificação opcional vinculada ao serviço quando `category_id` é informado e válido.
- **Usuário Administrador do Salão**: Ator com credencial válida e permissão para criar serviços no próprio salão.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das requisições válidas realizadas por admin autenticado retornam 201 com o serviço criado.
- **SC-002**: 100% das requisições sem autenticação válida são bloqueadas com erro de não autorizado.
- **SC-003**: 100% das requisições com usuário sem permissão de admin são bloqueadas com erro de permissão.
- **SC-004**: 100% das requisições com `name`, `price`, `duration_minutes` ou `commission_rate` fora das regras são rejeitadas por validação.
- **SC-005**: 100% das requisições com `category_id` inválido são rejeitadas e não geram serviço.
- **SC-006**: Em até uma consulta subsequente ao catálogo do salão, o serviço criado aparece com os dados cadastrados.
- **SC-007**: 100% das tentativas de cadastro com nome duplicado no mesmo salão retornam erro de conflito (409) sem criar novo serviço.

## Assumptions

- `category_id` é opcional e pode não ser informado no cadastro.
- Quando `active` não for enviado, o cadastro utiliza o padrão ativo.
- O preço informado segue formato monetário de duas casas decimais.
- As funções de autenticação e perfis (Funções #1-5) já estão operacionais.
- A listagem e validação de categorias (Função #14) já estão disponíveis para dependência desta funcionalidade.
