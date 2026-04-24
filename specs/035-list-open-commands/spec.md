# Feature Specification: Listar Comandas Abertas

**Feature Branch**: `035-list-open-commands`  
**Created**: 2026-04-23  
**Status**: Draft  
**Input**: User description: "Listar Comandas Abertas — GET /api/commands/open"

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Operador de caixa visualiza todas as comandas abertas (Priority: P1)

Um administrador ou operador de caixa acessa a tela do POS e vê a lista de todas as comandas abertas no salão, com os dados do cliente, o valor acumulado e a quantidade de itens. Isso permite ao operador saber quais clientes estão com comandas em aberto para processamento de pagamento.

**Why this priority**: É o fluxo principal — sem a lista de comandas abertas, o operador de caixa não consegue localizar e fechar uma comanda.

**Independent Test**: Consultar o endpoint com admin autenticado e verificar que a lista retorna todas as comandas com `is_paid = false`, com `count` correto, dados do cliente e `total_amount` correto.

**Acceptance Scenarios**:

1. **Given** um admin autenticado com comandas abertas no salão, **When** solicita a lista, **Then** recebe 200 com `count` e `open_commands` contendo todos os itens abertos, ordenados por `open_time` decrescente.
2. **Given** um admin autenticado sem nenhuma comanda aberta, **When** solicita a lista, **Then** recebe 200 com `count: 0` e `open_commands: []`.
3. **Given** uma requisição sem autenticação, **When** solicita a lista, **Then** recebe 401 `unauthorized`.
4. **Given** um usuário autenticado sem permissão (ex.: professional), **When** solicita a lista, **Then** recebe 403 `forbidden`.

---

### User Story 2 — Operador vê comanda sem cliente associado (Priority: P2)

Em casos onde a comanda foi aberta sem vínculo a um cliente (comanda avulsa), o sistema exibe a comanda na lista com `customer: null`, permitindo que o operador ainda a visualize e processe.

**Why this priority**: Complementa o fluxo principal com um edge case real do negócio — salões podem abrir comandas avulsas.

**Independent Test**: Consultar a lista com uma comanda sem `customer_id` e verificar que ela aparece com `customer: null`.

**Acceptance Scenarios**:

1. **Given** uma comanda aberta sem cliente associado, **When** o operador lista as comandas, **Then** a comanda aparece na lista com `customer: null` e os demais campos preenchidos.

---

### Edge Cases

- O que acontece se não houver comandas abertas? Retorna 200 com `count: 0` e `open_commands: []`.
- O que acontece com comandas soft-deleted (`deleted_at IS NOT NULL`)? São excluídas da lista silenciosamente.
- O que acontece com itens de comanda excluídos no cálculo de `items_count`? Itens com `deleted_at IS NOT NULL` não são contados.
- O que acontece se o usuário não tiver permissão? Retorna 403 `forbidden`.
- O que acontece se não houver autenticação? Retorna 401 `unauthorized`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE retornar todas as comandas com `is_paid = false` e `deleted_at IS NULL` pertencentes ao salão do usuário autenticado.
- **FR-002**: Cada comanda na lista DEVE incluir: identificador, dados do cliente (id, nome, telefone) ou `null`, horário de abertura, valor total acumulado e quantidade de itens não excluídos.
- **FR-003**: O sistema DEVE retornar o campo `count` com o total de comandas abertas na resposta.
- **FR-004**: A lista DEVE ser ordenada por `open_time` decrescente (comanda mais recente primeiro).
- **FR-005**: Somente usuários com papel `admin` ou `receptionist` PODEM consultar a lista; outros papéis recebem 403.
- **FR-006**: O sistema DEVE isolar os dados por salão — um usuário não pode ver comandas de outro salão.
- **FR-007**: Requisições sem autenticação válida DEVEM ser rejeitadas com 401.

### Key Entities

- **Comanda (cashier_ticket)**: Agrupamento de serviços consumidos por um cliente; possui status de pagamento, horário de abertura e valor total.
- **Cliente**: Pessoa associada à comanda; fornece nome e telefone para identificação na lista.
- **Item de Comanda**: Serviço individual dentro de uma comanda; a contagem de itens não excluídos compõe `items_count`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O operador visualiza a lista de comandas abertas em menos de 1 segundo para 95% das consultas.
- **SC-002**: 100% das requisições sem autenticação são rejeitadas antes de qualquer acesso a dados.
- **SC-003**: 100% das requisições de usuários sem permissão (não admin/receptionist) recebem 403.
- **SC-004**: O `count` retornado coincide exatamente com o número de itens em `open_commands` em 100% das respostas.

## Assumptions

- Somente os papéis `admin` e `receptionist` têm acesso à lista de comandas — profissionais não acessam o caixa diretamente.
- `total_amount` é o valor acumulado já armazenado na comanda (não recalculado na consulta).
- `items_count` considera apenas itens com `deleted_at IS NULL`.
- Não há paginação nesta versão — o volume de comandas abertas simultaneamente é suficientemente pequeno (tipicamente < 50).
- Comandas sem cliente (`customer_id IS NULL`) são válidas e aparecem na lista com `customer: null`.
- O isolamento por salão é garantido pelo `salon_id` do perfil do usuário autenticado.
