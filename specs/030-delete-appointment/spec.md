# Feature Specification: Deletar Agendamento

**Feature Branch**: `030-delete-appointment`  
**Created**: 2026-04-23  
**Status**: Draft  
**Input**: Função #30 — DELETE /api/appointments/:id

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Excluir Agendamento com Soft Delete (Priority: P1)

Administrador autenticado remove um agendamento da agenda sem apagar fisicamente o registro, marcando-o como deletado logicamente.

**Why this priority**: A exclusão de agendamentos incorretos é necessária para manter a agenda operacional e evitar ruído em relatórios e listagens.

**Independent Test**: Com JWT de admin válido e `id` existente, chamar `DELETE /api/appointments/:id` deve retornar `200` com mensagem de sucesso e o registro não deve mais aparecer em consultas ativas.

**Acceptance Scenarios**:

1. **Given** um admin autenticado e um agendamento existente não deletado, **When** ele chama `DELETE /api/appointments/:id`, **Then** o sistema define `deleted_at` e retorna `200` com `"Agendamento deletado com sucesso"`.
2. **Given** um agendamento inexistente ou já deletado, **When** o admin chama `DELETE /api/appointments/:id`, **Then** o sistema retorna erro de não encontrado.
3. **Given** um usuário sem autenticação válida, **When** tenta deletar agendamento, **Then** o sistema retorna erro de não autorizado.
4. **Given** um usuário autenticado sem role `admin`, **When** tenta deletar agendamento, **Then** o sistema retorna erro de permissão.
5. **Given** um `id` inválido, **When** a requisição é processada, **Then** o sistema retorna erro de validação.

### Edge Cases

- Requisição repetida de delete para o mesmo agendamento após soft delete: deve retornar não encontrado.
- Tentativa de deletar agendamento de outro salão: deve ser tratada como não encontrado no escopo do usuário.
- Falha de banco durante atualização de `deleted_at`: deve retornar erro interno sem resposta de sucesso.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O endpoint DEVE exigir autenticação JWT válida.
- **FR-002**: O endpoint DEVE permitir deleção apenas para usuários com role `admin`.
- **FR-003**: O parâmetro `id` DEVE ser validado antes da operação de delete.
- **FR-004**: O sistema DEVE executar soft delete do agendamento, preenchendo `deleted_at` com timestamp atual.
- **FR-005**: O sistema DEVE aplicar o soft delete apenas em registros com `deleted_at IS NULL`.
- **FR-006**: Para agendamento inexistente, já deletado ou fora de escopo do salão, o sistema DEVE retornar erro de não encontrado.
- **FR-007**: Em caso de sucesso, o endpoint DEVE retornar `200` com mensagem `"Agendamento deletado com sucesso"`.
- **FR-008**: O endpoint DEVE manter compatibilidade com autenticação e autorização definidas nas Funções #1-5.
- **FR-009**: O endpoint DEVE preservar isolamento de tenant por salão durante a deleção.

### Key Entities

- **Agendamento (Appointment)**: Entidade de agenda com campos de identificação, vínculo ao salão e marcação de soft delete (`deleted_at`).
- **Soft Delete Marker**: Campo `deleted_at` usado para excluir logicamente sem remoção física do registro.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das deleções elegíveis por admin retornam `200` com a mensagem de sucesso definida.
- **SC-002**: 100% das tentativas sem JWT válido retornam erro de não autorizado.
- **SC-003**: 100% das tentativas por usuário sem role `admin` retornam erro de permissão.
- **SC-004**: 100% das tentativas para agendamentos inexistentes/já deletados retornam erro de não encontrado.

## Assumptions

- O parâmetro `:id` desta função representa o identificador interno usado pela API de agendamentos para delete.
- O módulo já utiliza `deleted_at` como padrão de exclusão lógica para entidades de agenda.
- As listagens de agendamentos continuam filtrando `deleted_at IS NULL`, portanto agendamentos deletados deixam de aparecer automaticamente.
- A deleção não exige fluxo de auditoria adicional além do padrão atual do módulo de agendamentos.
