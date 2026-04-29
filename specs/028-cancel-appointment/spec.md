# Feature Specification: Cancelar Agendamento

**Feature Branch**: `028-cancel-appointment`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #28 — PATCH /api/appointments/:id/cancel

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cancelar Agendamento Existente (Priority: P1)

Usuário autenticado com permissão no módulo de agendamentos cancela um agendamento existente para sinalizar que o atendimento não ocorrerá.

**Why this priority**: Cancelamento é uma ação operacional crítica para manter a agenda correta e evitar conflitos no atendimento diário.

**Independent Test**: Com JWT válido e agendamento existente no escopo do usuário, chamar `PATCH /api/appointments/:id/cancel` deve retornar `200` com `status: "Cancelado"` e `updated_at`.

**Acceptance Scenarios**:

1. **Given** um usuário autenticado com permissão e um agendamento existente, **When** ele chama `PATCH /api/appointments/:id/cancel`, **Then** o sistema atualiza o status para `Cancelado` e retorna `200` com `id`, `status` e `updated_at`.
2. **Given** um agendamento já `Cancelado`, **When** o usuário chama `PATCH /api/appointments/:id/cancel`, **Then** o sistema retorna `200` mantendo o status `Cancelado`.
3. **Given** um `id` inválido (não inteiro positivo), **When** a requisição é processada, **Then** o sistema retorna erro de validação.
4. **Given** usuário sem autenticação válida, **When** tenta cancelar, **Then** o sistema retorna erro de não autorizado.
5. **Given** agendamento inexistente, deletado logicamente ou fora do salão do usuário, **When** tenta cancelar, **Then** o sistema retorna erro de não encontrado.
6. **Given** usuário com perfil `professional`, **When** tenta cancelar agendamento de outro funcionário, **Then** o sistema retorna erro de permissão.

### Edge Cases

- Duas requisições de cancelamento simultâneas para o mesmo agendamento: ambas devem convergir para estado final `Cancelado`.
- Agendamento com `deleted_at IS NOT NULL`: nunca pode ser cancelado e deve retornar `not_found`.
- Usuário autenticado sem perfil ativo no salão: deve ser tratado como não autorizado.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O endpoint DEVE exigir autenticação JWT válida para processar o cancelamento.
- **FR-002**: O parâmetro `id` da rota DEVE ser validado como inteiro positivo.
- **FR-003**: O sistema DEVE localizar o agendamento por `public_id` no escopo do `salon_id` do usuário autenticado e ignorar registros com `deleted_at`.
- **FR-004**: O endpoint DEVE permitir apenas perfis `admin`, `receptionist` e `professional`.
- **FR-005**: Para perfil `professional`, o cancelamento DEVE ser permitido somente em agendamentos onde o usuário é o funcionário responsável.
- **FR-006**: Para agendamento inexistente, deletado ou fora do salão, o sistema DEVE retornar erro de não encontrado.
- **FR-007**: Quando elegível, o sistema DEVE atualizar o status do agendamento para `Cancelado`.
- **FR-008**: O sistema DEVE registrar `updated_at` na atualização de cancelamento.
- **FR-009**: A resposta de sucesso DEVE retornar `id`, `status` e `updated_at` com status HTTP `200`.
- **FR-010**: Requisições repetidas de cancelamento para um agendamento já `Cancelado` DEVEM retornar `200` e manter o estado `Cancelado`.
- **FR-011**: O endpoint DEVE manter compatibilidade com as regras de autenticação/perfil definidas nas Funções #1-5.
- **FR-012**: O endpoint DEVE depender da estrutura base de agendamentos entregue pela Função #25.

### Key Entities

- **Agendamento (Appointment)**: Registro de atendimento identificado por `public_id`, com `status`, `updated_at`, `deleted_at`, `employee_id` e `salon_id`.
- **Estado do Agendamento**: Estado operacional do agendamento; nesta função, o estado alvo é `Cancelado`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% dos cancelamentos elegíveis retornam `200` com `status: "Cancelado"` e `updated_at`.
- **SC-002**: 100% das tentativas sem JWT válido são bloqueadas com erro de não autorizado.
- **SC-003**: 100% das tentativas com agendamento inexistente, deletado ou fora de escopo retornam erro de não encontrado.
- **SC-004**: A operação de cancelamento responde em menos de 1 segundo em condições normais.

## Assumptions

- O `:id` da rota representa o identificador público inteiro (`appointments.public_id`) já adotado no módulo.
- O isolamento multi-tenant por `salon_id` segue o mesmo padrão das demais funções de agendamentos.
- A matriz de permissões segue o padrão da função de confirmação: `admin`/`receptionist` no salão inteiro e `professional` apenas nos próprios agendamentos.
- O campo `updated_at` já está disponível na tabela `appointments`.
