# Feature Specification: Buscar Disponibilidade

**Feature Branch**: `029-availability-slots`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #29 — GET /api/availability

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Consultar Slots Disponíveis de um Funcionário (Priority: P1)

Um usuário (cliente, recepcionista ou admin) consulta os horários disponíveis de um funcionário específico em uma data, optionalmente informando o serviço desejado, e recebe uma lista de slots de tempo livres para agendamento.

**Why this priority**: É o coração do fluxo de agendamento — sem disponibilidade não é possível criar um novo atendimento com horário válido.

**Independent Test**: Pode ser testado isoladamente consultando um funcionário com agendamentos cadastrados e verificando que os slots retornados não se sobrepõem a nenhum agendamento existente.

**Acceptance Scenarios**:

1. **Given** funcionário com agendamento das 10h às 10h45, **When** consulta disponibilidade para serviço de 45min no mesmo dia, **Then** retorna slots que não incluem o intervalo 10h–10h45.
2. **Given** funcionário sem nenhum agendamento no dia, **When** consulta disponibilidade, **Then** retorna todos os slots do horário comercial (09h–18h, intervalos de 15min, excluindo o último slot que ultrapassaria 18h).
3. **Given** parâmetros `employee_id` ou `date` ausentes, **When** consulta disponibilidade, **Then** retorna 400 com código `validation_error`.
4. **Given** `employee_id` que não existe ou não pertence ao salão, **When** consulta disponibilidade, **Then** retorna 404.
5. **Given** `service_id` fornecido, **When** consulta disponibilidade, **Then** usa a duração do serviço para calcular os slots (ignora `duration_minutes`).

---

### User Story 2 — Consultar Disponibilidade com Duração Personalizada (Priority: P2)

Quando nenhum serviço é informado, o usuário pode especificar a duração desejada do atendimento para calcular os slots disponíveis. Sem duração informada, usa o padrão de 45 minutos.

**Why this priority**: Permite usar a rota sem vincular a um serviço específico — útil para exibição de agenda ou serviços externos.

**Independent Test**: Pode ser testado consultando sem `service_id` e com `duration_minutes=60`, verificando que os slots retornados têm 60 minutos de duração.

**Acceptance Scenarios**:

1. **Given** consulta sem `service_id` e sem `duration_minutes`, **When** processado, **Then** usa duração padrão de 45 minutos para calcular slots.
2. **Given** consulta sem `service_id` e com `duration_minutes=60`, **When** processado, **Then** retorna slots de 60 minutos de duração.
3. **Given** `service_id` e `duration_minutes` ambos fornecidos, **When** processado, **Then** prioriza a duração do serviço e ignora `duration_minutes`.
4. **Given** `duration_minutes=200` (maior que o horário comercial disponível), **When** processado, **Then** retorna lista vazia de slots.

---

### Edge Cases

- O que acontece quando `date` é uma data passada? → Retorna disponibilidade normalmente (para fins de histórico/consulta); não há restrição de data futura.
- O que acontece quando `duration_minutes=0` ou negativo? → 400 `validation_error`.
- O que acontece quando todos os slots do dia estão ocupados? → Retorna `available_slots: []` com `total_available: 0`.
- O que acontece quando o slot calculado ultrapassa 18h? → Slot descartado (não entra na lista).
- O que acontece quando `service_id` é fornecido mas não existe no salão? → 404 `service_not_found`.
- Agendamentos com status `Cancelado` não bloqueiam slots.

## Clarifications

### Session 2026-04-22

- Q: A rota requer autenticação JWT ou pode ser acessada sem login? → A: Autenticação JWT obrigatória (401 sem token); `salon_id` identificado pelo perfil do usuário autenticado.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE exigir autenticação JWT válida; requisições sem sessão resultam em 401. O sistema DEVE exigir `employee_id` e `date` (YYYY-MM-DD) como parâmetros obrigatórios; ausência de qualquer um resulta em 400.
- **FR-002**: O sistema DEVE calcular a duração dos slots a partir de `service_id` (se fornecido), ou `duration_minutes` (se fornecido), ou usar 45 minutos como padrão.
- **FR-003**: O sistema DEVE retornar slots dentro do horário comercial de 09h00 a 18h00 no fuso horário do salão (America/Sao_Paulo).
- **FR-004**: O sistema DEVE gerar candidatos de slot em intervalos fixos de 15 minutos dentro do horário comercial.
- **FR-005**: O sistema DEVE excluir da lista qualquer slot cujo intervalo `[start, end)` se sobreponha a um agendamento ativo (não cancelado, não deletado) do funcionário no mesmo dia.
- **FR-006**: O sistema DEVE excluir slots cujo `end_time` ultrapasse 18h00.
- **FR-007**: O sistema DEVE validar que `employee_id` pertence ao salão associado ao contexto da requisição; retornar 404 se não encontrado.
- **FR-008**: Se `service_id` for fornecido, o sistema DEVE buscar e validar que o serviço existe no salão; retornar 404 `service_not_found` se não encontrado.
- **FR-009**: A resposta DEVE incluir: `employee_id` (integer public_id), `employee_name`, `date`, `available_slots` (array de objetos com `start_time`, `end_time`, `duration_minutes`), `total_available`.

### Key Entities

- **Slot de disponibilidade**: Intervalo de tempo `[start_time, end_time)` dentro do horário comercial em que o funcionário está livre. `start_time` e `end_time` são strings ISO 8601 UTC.
- **Agendamento bloqueante**: Qualquer agendamento do funcionário no dia com `deleted_at IS NULL` e `status != 'Cancelado'` que se sobreponha ao slot candidato.
- **Horário comercial**: 09h00–18h00 no fuso America/Sao_Paulo, convertido para UTC na consulta.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A lista de slots disponíveis é retornada em menos de 1 segundo para qualquer consulta.
- **SC-002**: 100% dos slots retornados não se sobrepõem a nenhum agendamento ativo do funcionário no dia.
- **SC-003**: Slot candidato que ultrapasse 18h nunca aparece na resposta.
- **SC-004**: Duração de cada slot retornado corresponde exatamente à duração do serviço ou ao parâmetro informado.

## Assumptions

- Horário comercial fixo: 09h00–18h00 (America/Sao_Paulo). Não há configuração de horário por funcionário ou salão neste momento.
- Slots candidatos são gerados a cada 15 minutos (granularidade fixa), independentemente da duração do atendimento.
- A rota é acessível por qualquer usuário autenticado do salão (admin, receptionist, professional). Não é pública sem autenticação.
- `employee_id` nos query params é o `public_id` integer (mesmo padrão da listagem de employees).
- O salão é identificado pelo perfil do usuário autenticado — `employee_id` deve pertencer ao mesmo `salon_id`.
- Agendamentos com status `Cancelado` não bloqueiam slots.
- Quando `service_id` e `duration_minutes` são ambos fornecidos, `service_id` tem prioridade.
