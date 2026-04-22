# Feature Specification: Listar Funcionários

**Feature Branch**: `018-list-employees`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #20 — GET /api/employees

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visualizar o Quadro de Funcionários com Métricas (Priority: P1)

O administrador do salão precisa consultar a lista completa de funcionários ativos, com indicadores de desempenho — total de serviços realizados e comissões acumuladas — para acompanhar a produtividade da equipe. A listagem suporta paginação e busca por nome, e-mail ou telefone.

**Why this priority**: Sem essa listagem, o admin não tem visibilidade sobre quem são os funcionários do salão nem seus desempenhos, tornando a gestão de equipe impossível dentro do sistema.

**Independent Test**: Um administrador autenticado consegue acessar a lista de funcionários, navegar entre páginas e buscar por nome, e-mail ou telefone; cada funcionário exibe total de serviços e comissões calculadas corretamente.

**Acceptance Scenarios**:

1. **Given** que o administrador está autenticado, **When** ele solicita a lista de funcionários sem filtros, **Then** o sistema retorna a primeira página com até 20 funcionários, total de registros e número de páginas.
2. **Given** que existem mais de 20 funcionários ativos, **When** o administrador solicita a página 2 com limit=20, **Then** o sistema retorna os registros da segunda página corretamente.
3. **Given** que o administrador informa um termo de busca, **When** a listagem é solicitada, **Then** apenas funcionários cujo nome, e-mail ou telefone contenha o termo são retornados (busca case-insensitive).
4. **Given** que o administrador informa um termo que não corresponde a nenhum funcionário, **When** a listagem é solicitada, **Then** o sistema retorna lista vazia com total=0 e pages=0.
5. **Given** que um recepcionista tenta acessar a listagem, **When** a requisição é processada, **Then** o sistema retorna erro de permissão.
6. **Given** que o usuário não está autenticado, **When** tenta acessar a listagem, **Then** o sistema retorna erro de não autorizado.
7. **Given** que parâmetros de paginação inválidos são fornecidos (ex: page=0, limit=200), **When** a requisição é processada, **Then** o sistema retorna erro de validação.

---

### Edge Cases

- Funcionário sem nenhum serviço registrado: `total_services = 0` e `total_commissions = 0.00`.
- Busca com caracteres especiais (%, _, etc.): tratados como literais, sem injeção de padrões SQL.
- Paginação além do total de páginas (ex: page=99 quando só há 1): retorna lista vazia, sem erro.
- `limit` máximo permitido: 100 registros por página — valores acima são rejeitados com erro de validação.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Somente usuários com perfil de administrador podem listar funcionários; outros perfis recebem erro de permissão.
- **FR-002**: A listagem retorna apenas funcionários não excluídos (soft delete) do salão do administrador autenticado.
- **FR-003**: A resposta inclui métricas agregadas por funcionário: total de serviços realizados e soma das comissões calculadas com base na taxa de comissão de cada serviço.
- **FR-004**: A listagem suporta paginação via parâmetros `page` (mínimo 1, padrão 1) e `limit` (mínimo 1, máximo 100, padrão 20).
- **FR-005**: A listagem suporta busca case-insensitive por nome, e-mail ou telefone do funcionário via parâmetro `search` (opcional), aplicada com operador OR entre os três campos.
- **FR-006**: A resposta inclui os campos de paginação: `page`, `limit`, `total` (total de registros) e `pages` (total de páginas).
- **FR-007**: Funcionários são ordenados por data de criação, do mais recente ao mais antigo.

### Key Entities

- **Funcionário (Employee)**: Membro da equipe do salão. Identificado por `id` (integer público). Possui `name`, `email`, `phone` e `created_at`. O campo `user_id` existe internamente mas não é exposto na listagem. Excluídos logicamente via `deleted_at`.
- **Métricas do Funcionário**: Calculadas sob demanda — `total_services` (contagem de serviços realizados) e `total_commissions` (soma em reais, 2 casas decimais) derivadas dos itens de comandas.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A listagem de funcionários é retornada em menos de 2 segundos em condições normais, mesmo com cálculo de métricas agregadas.
- **SC-002**: 100% das tentativas de acesso por não-administradores são bloqueadas.
- **SC-003**: A busca por nome, e-mail ou telefone retorna resultados precisos independentemente de maiúsculas/minúsculas.
- **SC-004**: Paginação garante consistência — o total de registros retornado na resposta corresponde ao real número de funcionários ativos que satisfazem o filtro de busca.

## Assumptions

- Funcionários são isolados por `salon_id` — o admin só visualiza funcionários do próprio salão.
- As comissões são calculadas a partir dos itens de comandas (`cashier_ticket_items`) vinculados ao funcionário, usando a taxa de comissão do serviço executado.
- O campo `total_commissions` é calculado em tempo real na query — não há pré-computação ou cache.
- A busca (`search`) se aplica simultaneamente a `name`, `email` e `phone` com operador OR.
- Quando `search` é omitido ou vazio, todos os funcionários ativos do salão são retornados.
- O valor de `total_commissions` é retornado em reais com 2 casas decimais (não em centavos).
- Funcionários com `deleted_at IS NOT NULL` nunca aparecem na listagem.

## Clarifications

### Session 2026-04-22

- Q: A busca deve incluir o campo `phone` além de `name` e `email`? → A: Sim — busca em `name`, `email` e `phone` com operador OR.
- Q: O campo `user_id` deve ser incluído na response da listagem? → A: Não — omitido; campo interno sem utilidade na tela de listagem.
