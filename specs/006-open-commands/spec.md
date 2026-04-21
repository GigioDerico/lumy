# Feature Specification: Comandas Abertas

**Feature Branch**: `006-open-commands`  
**Created**: 2026-04-20  
**Status**: Draft  
**Input**: Função #8 — GET /api/commands/open (admin ou receptionist)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visualizar Comandas Abertas (Priority: P1)

Um administrador ou operador de caixa acessa a lista de comandas abertas (não pagas) para saber quais clientes ainda estão com consumo em aberto, permitindo acompanhar o fluxo do caixa e acionar o fechamento das contas pendentes.

**Why this priority**: É a consulta central do módulo de caixa — sem ela o operador não sabe quem está em débito e não pode fechar o turno.

**Independent Test**: Acessar o endpoint autenticado com admin ou receptionist → receber lista de comandas abertas com cliente, horário de abertura, total acumulado e quantidade de itens.

**Acceptance Scenarios**:

1. **Given** um admin autenticado com comandas abertas no salão, **When** acessa GET /api/commands/open, **Then** recebe a lista ordenada por horário de abertura descendente com `count` e `open_commands`.
2. **Given** um operador de caixa autenticado, **When** acessa o endpoint, **Then** recebe a mesma visão do admin (todas as comandas abertas do salão).
3. **Given** nenhuma comanda aberta no salão, **When** qualquer usuário autorizado consulta, **Then** recebe `{ "count": 0, "open_commands": [] }`.
4. **Given** um usuário não autenticado, **When** tenta acessar o endpoint, **Then** recebe erro 401.
5. **Given** um usuário autenticado sem papel de admin ou receptionist, **When** tenta acessar, **Then** recebe erro 403.

---

### Edge Cases

- Comanda com zero itens ainda aparece na listagem (comanda aberta sem itens adicionados).
- `total_amount` zerado é válido (comanda aberta sem valor ainda).
- Comandas com `deleted_at` preenchido não aparecem.
- Comanda de outro salão nunca aparece, mesmo que o `id` seja acessado diretamente via filtros.
- O que ocorre se o banco estiver indisponível → retorna 500 sem dados parciais.

## Clarifications

### Session 2026-04-21

- Q: O KPI card "Aberta" na página Recepção deve ser atualizado com o `count` real das comandas abertas, ou permanece mockado nesta feature? → A: Atualizar o KPI "Aberta" com o `count` real (reutiliza o hook `useOpenCommands()` sem custo adicional de rede).
- Q: O papel de acesso deve ser `receptionist` (role existente) ou criar um role `cashier` separado? → A: Usar `receptionist` — criar `cashier` exige migration de schema fora do escopo desta feature.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sistema DEVE permitir acesso ao endpoint somente para usuários autenticados com papel `admin` ou `receptionist` do mesmo salão.
- **FR-002**: Sistema DEVE retornar todas as comandas abertas (`is_paid = false`) do salão do usuário autenticado, ordenadas por `open_time` descendente.
- **FR-003**: Sistema DEVE incluir em cada comanda: identificador único, dados do cliente (id, nome, telefone), horário de abertura, valor total acumulado em reais e quantidade de itens.
- **FR-004**: Sistema DEVE excluir comandas deletadas logicamente (`deleted_at IS NOT NULL`) de todos os resultados.
- **FR-005**: Sistema DEVE retornar 401 para requisições sem autenticação válida.
- **FR-006**: Sistema DEVE retornar 403 para usuários autenticados sem papel `admin` ou `receptionist`.
- **FR-007**: Resposta DEVE incluir o campo `count` com o total de comandas abertas retornadas.
- **FR-008**: Valores de `total_amount` DEVEM ser retornados em reais (conversão de centavos para reais feita pelo sistema).
- **FR-009**: Sistema DEVE garantir isolamento multi-tenant — comandas de outro salão nunca aparecem na resposta.
- **FR-010**: Quantidade de itens (`items_count`) é contada pelos itens associados à comanda; comanda sem itens retorna `items_count: 0`.

### Key Entities

- **CashierTicket (Comanda)**: Registro de consumo aberto de um cliente; possui `id`, `salon_id`, `customer_id`, `open_time`, `total_amount` (centavos), `is_paid`, `deleted_at`.
- **CashierTicketItem (Item de Comanda)**: Item individual de consumo vinculado a uma comanda; possui `id`, `receptionist_ticket_id`.
- **Customer**: Cliente vinculado à comanda; fornece `id`, `name`, `phone`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Usuários autorizados visualizam todas as comandas abertas do salão em uma única consulta, sem precisar de chamadas adicionais.
- **SC-002**: A listagem exibe as comandas da mais recente para a mais antiga, facilitando a triagem de clientes que aguardam atendimento de caixa.
- **SC-003**: Usuários não autorizados (sem auth ou sem papel adequado) não têm acesso a nenhum dado de comanda.
- **SC-004**: Comandas de outros salões nunca aparecem na resposta, independentemente do contexto do usuário.
- **SC-005**: O campo `items_count` reflete com precisão o número de itens da comanda, permitindo ao caixa estimar o tempo de fechamento sem abrir cada comanda individualmente.
- **SC-006**: O KPI "Aberta" na página Recepção exibe o número real de comandas abertas do salão, sincronizado com a mesma consulta da listagem.

## Assumptions

- O papel `receptionist` é o equivalente ao operador de caixa no sistema atual — não existe role `cashier` separado; criar um exigiria migration de schema fora do escopo desta feature.
- `total_amount` é armazenado em centavos no banco e convertido para reais (float) na resposta.
- Não há filtros opcionais nesta versão — todas as comandas abertas do salão são retornadas (volume esperado: até ~50 por turno).
- Itens de comanda são contados via JOIN com a tabela `receptionist_ticket_items`; a contagem inclui apenas itens não deletados.
- `open_time` é armazenado em UTC no banco.
- As dependências Funções #1–5 (auth/profiles) e a tabela `receptionist_tickets` / `receptionist_ticket_items` devem existir antes do deploy.
