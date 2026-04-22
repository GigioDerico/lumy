# Feature Specification: Atualizar Agendamento

**Feature Branch**: `023-update-appointment`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #26 — PUT /api/appointments/:id

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Atualizar Campos de um Agendamento (Priority: P1)

Um admin ou recepcionista autenticado altera um ou mais campos de um agendamento existente (horário, funcionário, status ou observações) e recebe os dados atualizados como confirmação.

**Why this priority**: Operação central de gestão de agenda — sem ela não é possível corrigir horários, reatribuir profissionais nem mudar o status de um atendimento.

**Independent Test**: Pode ser testado isoladamente enviando uma requisição de atualização e verificando que os campos alterados são persistidos e refletidos na resposta.

**Acceptance Scenarios**:

1. **Given** admin autenticado e agendamento existente, **When** envia `start_time` e `employee_id` válidos sem conflito, **Then** retorna 200 com os campos atualizados e `end_time` recalculado com base na duração do serviço.
2. **Given** recepcionista autenticado, **When** atualiza apenas `status` para "Confirmado", **Then** retorna 200 com novo status; demais campos permanecem inalterados.
3. **Given** usuário não autenticado, **When** tenta atualizar agendamento, **Then** retorna 401.
4. **Given** admin autenticado, **When** envia apenas `notes`, **Then** retorna 200 com observações atualizadas; outros campos não sofrem alteração.

---

### User Story 2 — Detectar e Rejeitar Conflito de Horário (Priority: P2)

Ao alterar `start_time` ou `employee_id`, o sistema verifica se o novo horário colide com outro agendamento ativo do mesmo funcionário e rejeita a operação se houver sobreposição.

**Why this priority**: Garantir integridade da agenda; evitar que dois atendimentos sejam marcados para o mesmo profissional no mesmo horário.

**Independent Test**: Pode ser testado criando dois agendamentos para o mesmo funcionário e tentando sobrepor o horário do segundo com o do primeiro.

**Acceptance Scenarios**:

1. **Given** funcionário com agendamento das 10h às 10h45, **When** admin tenta mover outro agendamento do mesmo funcionário para 10h15, **Then** retorna 409 com código `appointment_conflict`.
2. **Given** funcionário com agendamento das 10h às 10h45, **When** admin move agendamento para 11h00 (sem sobreposição), **Then** retorna 200.
3. **Given** alteração apenas de `status` ou `notes` (sem mudança de horário/funcionário), **When** processado, **Then** verificação de conflito não é executada.

---

### User Story 3 — Restrição de Acesso para Profissional (Priority: P3)

Profissional autenticado só pode atualizar `status` e `notes` de seus próprios agendamentos; não pode alterar `start_time` nem `employee_id`.

**Why this priority**: Regra de negócio de segurança — profissionais gerenciam apenas seus próprios atendimentos e não podem mover agendamentos na agenda.

**Independent Test**: Pode ser testado com profissional autenticado tentando alterar `start_time` ou `employee_id` de seu próprio agendamento.

**Acceptance Scenarios**:

1. **Given** profissional autenticado e agendamento que é seu, **When** envia `status: "Finalizado"`, **Then** retorna 200.
2. **Given** profissional autenticado, **When** tenta alterar `start_time`, **Then** retorna 403 com código `forbidden_field`.
3. **Given** profissional autenticado, **When** tenta atualizar agendamento de outro funcionário, **Then** retorna 403.

---

### Edge Cases

- O que acontece quando o `id` não pertence ao salão do usuário autenticado? → 404 (não vaza existência).
- O que acontece quando o agendamento está `Cancelado` ou `Finalizado` e se tenta alterar `start_time` ou `employee_id`? → 422 com código `appointment_not_editable`.
- O que acontece quando nenhum campo válido é enviado no body? → 400 com código `validation_error`.
- O que acontece quando `employee_id` não existe ou não pertence ao salão? → 422 com código `employee_not_found`.
- Conflito com o próprio agendamento (mesmo id) ao verificar sobreposição: não deve ser contado como conflito.
- Agendamentos com status `Cancelado` ou `Finalizado` podem ter `status` e `notes` atualizados, mas não `start_time` nem `employee_id`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE verificar autenticação antes de processar qualquer atualização; requisições sem sessão válida resultam em 401.
- **FR-002**: O sistema DEVE aceitar atualizações parciais — apenas os campos presentes no body são alterados; campos ausentes permanecem inalterados.
- **FR-003**: O sistema DEVE recalcular `end_time` automaticamente quando `start_time` ou `employee_id` forem alterados, com base na duração do serviço vinculado ao agendamento.
- **FR-004**: O sistema DEVE verificar conflito de horário para o funcionário alvo quando `start_time` ou `employee_id` forem alterados, excluindo o próprio agendamento da verificação.
- **FR-005**: O sistema DEVE rejeitar a atualização com 409 se houver sobreposição de horário com outro agendamento ativo do mesmo funcionário.
- **FR-006**: Profissional autenticado DEVE poder atualizar apenas `status` e `notes` de seus próprios agendamentos; tentativa de alterar `start_time` ou `employee_id` resulta em 403.
- **FR-007**: O sistema DEVE rejeitar alteração de `start_time` ou `employee_id` em agendamentos com status `Cancelado` ou `Finalizado` com 422.
- **FR-008**: O sistema DEVE validar que `employee_id` (quando fornecido) pertence ao mesmo salão antes de aplicar a atualização.
- **FR-009**: A resposta de sucesso DEVE incluir: `id`, `start_time`, `end_time`, `employee_id`, `status`, `notes`, `updated_at`.

### Key Entities

- **Agendamento**: Registro de atendimento com cliente, serviço, funcionário, horário de início e fim, status e observações. Campos editáveis via esta rota: `start_time`, `employee_id`, `status`, `notes`.
- **Conflito de horário**: Sobreposição entre o intervalo `[start_time, end_time)` do agendamento editado e qualquer outro agendamento ativo do mesmo funcionário (`deleted_at IS NULL`, status ≠ Cancelado).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Atualização de agendamento é confirmada em menos de 2 segundos do envio da requisição.
- **SC-002**: 100% das tentativas de sobreposição de horário são detectadas e rejeitadas antes de persistir a alteração.
- **SC-003**: Profissional não consegue alterar horário ou funcionário de nenhum agendamento, mesmo em cenários de manipulação direta da requisição.
- **SC-004**: Atualizações parciais preservam integralmente todos os campos não informados no body.

## Clarifications

### Session 2026-04-22

- Q: A coluna `updated_at` já existe em `appointments` ou deve ser criada nesta feature? → A: Criar migration `030_appointments_add_updated_at.sql` nesta feature (coluna não existe ainda).

## Assumptions

- Campos editáveis: `start_time`, `employee_id`, `status`, `notes`. Os campos `customer_id` e `service_id` não são editáveis por esta rota.
- `end_time` é sempre derivado de `start_time` + duração do serviço; não pode ser enviado no body.
- O `employee_id` no body é o `public_id` inteiro da tabela `employees` (mesmo padrão da listagem e criação).
- A coluna `updated_at` **não existe** na tabela `appointments` e deve ser adicionada via migration `030_appointments_add_updated_at.sql` nesta feature, com trigger automático (mesmo padrão de `employees`).
- Profissional só acessa agendamentos onde ele é o funcionário vinculado.
- Agendamento de outro salão retorna 404 para não vazar existência de registros.
