# Feature Specification: Visualizar Comanda Detalhes

**Feature Branch**: `036-view-command-details`  
**Created**: 2026-04-23  
**Status**: Draft  
**Input**: User description: "Função #34: Visualizar Comanda Detalhes — GET /api/commands/:id"

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Caixa visualiza detalhes completos de uma comanda (Priority: P1)

Um usuário com permissão de caixa ou administrador abre uma comanda específica e visualiza os dados principais: cliente, horário de abertura, total, status de pagamento e todos os itens com serviço e profissional responsável. Isso permite conferência antes de ações como pagamento, edição ou fechamento.

**Why this priority**: É fluxo crítico do caixa. Sem os detalhes da comanda, o operador não consegue validar cobrança nem confirmar o consumo registrado.

**Independent Test**: Com usuário autenticado (admin/cashier), consultar uma comanda existente com itens e validar que a resposta 200 inclui cabeçalho da comanda + array `items` completo, com vínculos de serviço e funcionário.

**Acceptance Scenarios**:

1. **Given** uma comanda existente e ativa, **When** usuário admin/cashier solicita `GET /api/commands/:id`, **Then** recebe 200 com dados da comanda, cliente e itens.
2. **Given** uma comanda com mais de um item, **When** consulta detalhes, **Then** todos os itens ativos são retornados com `service`, `employee`, `price` e `quantity`.
3. **Given** uma comanda sem itens, **When** consulta detalhes, **Then** recebe 200 com `items: []`.

---

### User Story 2 — Caixa visualiza comanda sem cliente associado (Priority: P2)

Quando a comanda foi aberta sem cliente vinculado, o sistema ainda retorna os detalhes da comanda para continuidade do atendimento.

**Why this priority**: O processo operacional permite comanda avulsa; bloquear visualização nesses casos quebraria o fluxo real da recepção/caixa.

**Independent Test**: Consultar uma comanda válida sem `customer_id` e validar retorno 200 com dados da comanda e `customer` nulo.

**Acceptance Scenarios**:

1. **Given** uma comanda sem cliente associado, **When** usuário autorizado consulta os detalhes, **Then** recebe 200 com `customer: null` e os demais campos preenchidos.

---

### User Story 3 — Sistema protege comandas contra acesso indevido (Priority: P3)

Usuários sem permissão de caixa/admin ou não autenticados não conseguem acessar os detalhes da comanda.

**Why this priority**: A comanda contém dados financeiros e de clientes, exigindo controle de acesso rígido.

**Independent Test**: Executar a consulta sem token e com papel sem permissão, validando rejeição apropriada em ambos os casos.

**Acceptance Scenarios**:

1. **Given** uma requisição sem autenticação válida, **When** consulta `GET /api/commands/:id`, **Then** recebe 401.
2. **Given** um usuário autenticado sem papel permitido, **When** consulta a comanda, **Then** recebe 403.

---

### Edge Cases

- Comanda inexistente para o `id` informado retorna 404.
- Comanda soft-deleted (`deleted_at` preenchido) não deve ser retornada e responde 404.
- Itens soft-deleted da comanda não aparecem no array `items`.
- Comanda sem cliente vinculado deve retornar `customer: null` sem erro.
- Comanda com valor total zero deve ser retornada normalmente para conferência.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE permitir consulta de detalhes de comanda por identificador único.
- **FR-002**: O sistema DEVE retornar os campos da comanda: `id`, `customer_id`, `open_time`, `total_amount` e `is_paid`.
- **FR-003**: O sistema DEVE retornar os dados do cliente associado (`name`, `phone`, `email`) quando houver vínculo; caso contrário, `customer` deve ser `null`.
- **FR-004**: O sistema DEVE retornar todos os itens ativos da comanda, incluindo para cada item: `id`, `service` (`id`, `name`), `employee` (`id`, `name`), `price` e `quantity`.
- **FR-005**: Apenas usuários autenticados com papel `admin` ou `cashier` PODEM acessar este endpoint.
- **FR-006**: Requisições sem autenticação válida DEVEM retornar 401.
- **FR-007**: Usuários autenticados sem permissão DEVEM receber 403.
- **FR-008**: Quando a comanda não existir ou estiver excluída logicamente, o sistema DEVE retornar 404.
- **FR-009**: A resposta de sucesso DEVE seguir o contrato definido para `Response 200`, preservando estrutura e nomes de campos.
- **FR-010**: O acesso DEVE respeitar isolamento por salão, impedindo visualização de comanda de outro salão.

### Key Entities

- **Comanda (cashier_ticket)**: Registro principal de consumo no caixa com status de pagamento, total e horário de abertura.
- **Cliente**: Entidade opcional vinculada à comanda para identificação de contato.
- **Item de Comanda (cashier_ticket_item)**: Itens consumidos dentro da comanda, com referência ao serviço, profissional e valores.
- **Serviço**: Catálogo de procedimentos usados para identificar o que foi consumido no item.
- **Funcionário**: Profissional responsável pela execução do serviço em cada item.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das consultas autorizadas para comandas existentes retornam payload completo conforme contrato.
- **SC-002**: 100% das consultas sem autenticação recebem 401 e sem exposição de dados da comanda.
- **SC-003**: 100% das consultas de usuários sem permissão recebem 403.
- **SC-004**: 100% das consultas para comandas inexistentes ou excluídas logicamente retornam 404.
- **SC-005**: Em 100% das respostas de sucesso, o número de itens retornado corresponde aos itens ativos da comanda (excluindo soft-deleted).

## Assumptions

- Os papéis autorizados são exatamente `admin` e `cashier` para esta funcionalidade.
- A comanda pode existir com ou sem cliente associado.
- O campo `quantity` faz parte do modelo de itens de comanda e deve ser retornado para cada item.
- O valor `total_amount` já está persistido na comanda e é retornado como fonte oficial de total.
- O isolamento entre salões já está disponível no contexto de autenticação e deve ser aplicado nesta consulta.
