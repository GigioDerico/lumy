# Feature Specification: Registrar Pagamento

**Feature Branch**: `038-register-payment`  
**Created**: 2026-04-24  
**Status**: Draft  
**Input**: User description: "Função #36: Registrar Pagamento — POST /api/payments"

## Clarifications

### Session 2026-04-24

- Q: Quando o valor pago atingir o total da comanda, deve apenas marcar paga ou executar fechamento completo? → A: Executar fechamento completo.
- Q: Qual formato dos identificadores no contrato desta função? → A: IDs numéricos no contrato (`id`, `comanda_id`).
- Q: O campo `reference` deve ser persistido? → A: Não. Apenas opcional na entrada.
- Q: Se a comanda já estiver paga, deve aceitar novo pagamento? → A: Não. Rejeitar com erro.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Operador registra pagamento em comanda aberta (Priority: P1)

Um operador de caixa autenticado registra um pagamento para uma comanda aberta informando método e valor (com `reference` opcional). O sistema grava o pagamento e devolve os dados do lançamento.

**Why this priority**: É o fluxo essencial da função #36 para operação de caixa e conciliação financeira diária.

**Independent Test**: Chamar `POST /api/payments` com payload válido para comanda em aberto e validar retorno `201 Created`.

**Acceptance Scenarios**:

1. **Given** uma comanda aberta do salão do usuário, **When** admin/cashier envia um pagamento válido, **Then** retorna 201 com `id`, `comanda_id`, `payment_method`, `amount`, `paid_at` e `recorded_by`.
2. **Given** um pagamento com `reference` preenchido, **When** o pagamento é registrado, **Then** a operação é aceita normalmente sem exigir persistência de `reference`.
3. **Given** uma comanda inexistente ou de outro salão, **When** o pagamento é solicitado, **Then** retorna 404.

---

### User Story 2 — Sistema executa fechamento completo ao atingir total (Priority: P1)

Quando o pagamento acumulado atingir (ou ultrapassar) o total da comanda, o sistema deve executar o fechamento completo da comanda, incluindo os efeitos financeiros vinculados ao fechamento.

**Why this priority**: Garante consistência entre recebimento, status da comanda e efeitos financeiros obrigatórios de fechamento.

**Independent Test**: Registrar pagamento que complete o total e verificar que a comanda é fechada com os mesmos efeitos da função de fechar comanda.

**Acceptance Scenarios**:

1. **Given** comanda aberta com total R$ 540,00 e saldo pendente de R$ 540,00, **When** registra pagamento de R$ 540,00, **Then** a comanda é fechada completamente.
2. **Given** comanda aberta com saldo pendente de R$ 240,00, **When** registra pagamento de R$ 240,00, **Then** a comanda é fechada completamente.
3. **Given** comanda cujo pagamento ainda não atinge o total, **When** registra pagamento parcial, **Then** a comanda permanece em aberto.

---

### User Story 3 — Sistema aplica validações e controle de acesso (Priority: P1)

A operação só pode ser executada por perfis autorizados e deve bloquear valores e estados inválidos.

**Why this priority**: Mutação financeira exige validação rigorosa e bloqueio de uso indevido.

**Independent Test**: Testar chamadas sem autenticação, sem permissão, com valor inválido e comanda já paga.

**Acceptance Scenarios**:

1. **Given** requisição sem autenticação, **When** `POST /api/payments` é chamado, **Then** retorna 401.
2. **Given** usuário autenticado sem permissão de caixa, **When** tenta registrar pagamento, **Then** retorna 403.
3. **Given** comanda já paga, **When** tenta registrar novo pagamento, **Then** retorna erro de conflito (409).
4. **Given** `amount <= 0` ou `payment_method` inválido, **When** tenta registrar pagamento, **Then** retorna erro de validação sem persistência.

---

### Edge Cases

- `comanda_id` inválido (não inteiro positivo) retorna erro de validação.
- `payment_method` fora do domínio permitido retorna erro de validação.
- `amount <= 0` retorna erro de validação.
- Comanda soft-deletada é tratada como não encontrada.
- Comanda já paga retorna erro de conflito e não gera novo pagamento.
- Pagamento que ultrapassa o saldo pendente é aceito, desde que dispare fechamento completo com estado consistente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE expor `POST /api/payments` para registrar pagamentos de comandas.
- **FR-002**: O payload DEVE aceitar `comanda_id` (numérico), `payment_method`, `amount` e `reference` opcional.
- **FR-003**: O sistema DEVE validar que `comanda_id` é inteiro positivo.
- **FR-004**: O sistema DEVE validar que `payment_method` pertence ao conjunto permitido de métodos de pagamento do caixa.
- **FR-005**: O sistema DEVE validar que `amount > 0` antes de persistir.
- **FR-006**: O sistema DEVE validar que a comanda existe, pertence ao salão do usuário autenticado, está ativa e não está paga.
- **FR-007**: Após validações, o sistema DEVE registrar o pagamento e retornar `201 Created` com o contrato definido.
- **FR-008**: O campo `reference` DEVE ser aceito como opcional de entrada e NÃO DEVE ser persistido nesta função.
- **FR-009**: Se após o registro o total pago acumulado da comanda atingir ou ultrapassar `total_amount`, o sistema DEVE executar o fechamento completo da comanda (mesmos efeitos da função de fechamento).
- **FR-010**: Se o total pago acumulado for inferior ao total da comanda, a comanda DEVE permanecer em aberto.
- **FR-011**: Comanda já paga DEVE rejeitar novo registro de pagamento com erro de conflito.
- **FR-012**: Apenas usuários com papel `admin` ou `cashier` PODEM executar a operação.
- **FR-013**: Requisições sem autenticação DEVEM retornar 401.
- **FR-014**: Requisições autenticadas sem permissão DEVEM retornar 403.
- **FR-015**: O isolamento por salão DEVE ser respeitado em toda a operação.

### Key Entities *(include if feature involves data)*

- **Pagamento (`payment_record`)**: Registro financeiro associado a uma comanda com método, valor, data/hora e usuário responsável.
- **Comanda (`cashier_ticket`)**: Entidade de caixa com total acumulado e status de pagamento, passível de fechamento completo ao atingir total.
- **Perfil de Operação (`profile`)**: Usuário autenticado com papel e vínculo de salão para autorização da operação.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% dos pagamentos válidos em comanda aberta retornam `201 Created`.
- **SC-002**: 100% das requisições sem autenticação retornam 401 antes de qualquer escrita.
- **SC-003**: 100% das requisições sem permissão retornam 403.
- **SC-004**: 100% das comandas cujo total pago acumulado alcança o total são fechadas completamente na mesma operação.
- **SC-005**: 0% de pagamentos em comandas já pagas são persistidos.

## Assumptions

- O contrato desta função usa IDs numéricos (`id`, `comanda_id`) para API pública.
- Internamente o sistema pode manter identificadores técnicos distintos, desde que o contrato externo da função seja preservado.
- Valores monetários seguem armazenamento em centavos no banco e exposição em reais na API.
- `reference` é apenas metadado de entrada para uso operacional imediato e não compõe persistência nesta feature.
- O fechamento completo acionado por este endpoint deve reutilizar a lógica transacional já definida para fechamento de comanda.
