# Feature Specification: Confirmar Agendamento

**Feature Branch**: `024-confirm-appointment`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #27 — PATCH /api/appointments/:id/confirm

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Confirmar Agendamento Pendente (Priority: P1)

Usuário autenticado com permissão no módulo de agendamentos confirma um agendamento existente para mudar o status para `Confirmado`, registrando o horário da atualização e refletindo imediatamente na agenda.

**Why this priority**: Confirmar agendamento é uma ação operacional recorrente na recepção e impacta diretamente o fluxo de atendimento diário.

**Independent Test**: Com JWT válido e agendamento elegível, chamar `PATCH /api/appointments/:id/confirm` deve retornar 200 com `status: "Confirmado"` e `updated_at`.

**Acceptance Scenarios**:

1. **Given** um usuário autenticado com permissão e um agendamento existente em status `Pendente`, **When** ele chama `PATCH /api/appointments/:id/confirm`, **Then** o sistema atualiza para `Confirmado` e retorna 200 com `id`, `status` e `updated_at`.
2. **Given** um agendamento já `Confirmado`, **When** o usuário tenta confirmar novamente, **Then** o sistema rejeita com erro de regra de negócio.
3. **Given** um agendamento já `Finalizado`, **When** o usuário tenta confirmar, **Then** o sistema rejeita com erro de regra de negócio.
4. **Given** um `id` inválido (não inteiro positivo), **When** a requisição é processada, **Then** o sistema retorna erro de validação.
5. **Given** usuário sem autenticação válida, **When** tenta confirmar, **Then** o sistema retorna erro de não autorizado.
6. **Given** agendamento inexistente, deletado logicamente ou fora do salão do usuário, **When** o usuário tenta confirmar, **Then** o sistema retorna erro de não encontrado.
7. **Given** usuário com perfil `employee`, **When** tenta confirmar agendamento de outro funcionário, **Then** o sistema retorna erro de permissão.

### Edge Cases

- Confirmação concorrente do mesmo agendamento por dois usuários: apenas a primeira atualização efetiva deve prevalecer; a segunda deve receber erro de estado inválido (já confirmado/finalizado).
- Agendamento com `deleted_at IS NOT NULL`: nunca pode ser confirmado.
- Agendamento com status `Cancelado`: tratado como elegível para confirmação nesta versão (não bloqueado pela regra atual).
- Usuário autenticado sem perfil ativo no salão: deve ser tratado como não autorizado.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O endpoint DEVE exigir autenticação JWT válida para processar a confirmação.
- **FR-002**: O parâmetro `id` da rota DEVE ser validado como inteiro positivo.
- **FR-003**: O sistema DEVE localizar o agendamento por `id` no escopo do salão do usuário autenticado e ignorar registros com `deleted_at`.
- **FR-004**: O sistema DEVE rejeitar confirmação quando o status atual for `Confirmado` ou `Finalizado`, retornando `422` com `error: "invalid_status_transition"`.
- **FR-005**: Quando elegível, o sistema DEVE atualizar o status para `Confirmado` e registrar `updated_at` com timestamp UTC atual.
- **FR-006**: A resposta de sucesso DEVE retornar `id`, `status` e `updated_at` com status HTTP 200.
- **FR-007**: Para agendamento inexistente, deletado ou fora de escopo do salão, o sistema DEVE retornar erro de não encontrado.
- **FR-008**: O endpoint DEVE manter compatibilidade com as regras de autenticação/perfil definidas nas Funções #1-5.
- **FR-009**: O endpoint DEVE depender da estrutura base de agendamentos entregue pela Função #25.
- **FR-010**: Perfis `admin` e `receptionist` DEVEM poder confirmar qualquer agendamento do próprio salão; perfil `employee` DEVE poder confirmar apenas agendamentos em que é o funcionário responsável.
- **FR-011**: Agendamentos com status `Cancelado` DEVEM ser elegíveis para confirmação, atualizando para `Confirmado`.
- **FR-012**: O parâmetro `:id` DEVE representar o `public_id` inteiro do agendamento (identificador público), não o UUID interno.

### Key Entities

- **Agendamento (Appointment)**: Registro de atendimento do salão identificado por `id` público, com `status`, `updated_at`, `deleted_at` e vínculo ao `salon_id`.
- **Estado do Agendamento**: Máquina de estados simplificada para esta função; transição alvo é `* -> Confirmado`, exceto quando estado atual for `Confirmado` ou `Finalizado`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das confirmações elegíveis retornam 200 com `status: "Confirmado"` e `updated_at`.
- **SC-002**: 100% das tentativas sem JWT válido são bloqueadas com erro de não autorizado.
- **SC-003**: 100% das tentativas de confirmar agendamentos já `Confirmado` ou `Finalizado` são rejeitadas sem alteração em banco.
- **SC-004**: A operação de confirmação responde em menos de 1 segundo em condições normais.

## Assumptions

- O `id` da rota representa o identificador público inteiro do agendamento, consistente com as demais funções do módulo.
- O isolamento multi-tenant por `salon_id` segue o mesmo padrão adotado nas funções de listagem/atualização de agendamentos.
- O campo `updated_at` já existe na tabela `appointments` (ou é disponibilizado pelas dependências anteriores do módulo).
- O status `Cancelado` não está na lista de bloqueio desta função e pode ser confirmado novamente nesta versão.

## Clarifications

### Session 2026-04-22

- Q: Quais perfis podem confirmar agendamentos? → A: `admin` e `receptionist` confirmam qualquer agendamento do salão; `employee` confirma apenas os próprios agendamentos.
- Q: Qual status code para tentativa de confirmar agendamento já `Confirmado`/`Finalizado`? → A: Retornar `422` com `error: "invalid_status_transition"`.
- Q: Status `Cancelado` pode ser confirmado? → A: Sim, `Cancelado` pode ser confirmado e voltar para `Confirmado`.
- Q: O `:id` da rota representa qual identificador? → A: `:id` é o `public_id` inteiro do agendamento.
