# Feature Specification: Buscar Cliente por ID

**Feature Branch**: `010-get-customer-detail`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: GET /api/customers/:id — perfil completo de um cliente com métricas e histórico de serviços

## Clarifications

### Session 2026-04-21

- Q: A feature inclui uma página frontend de detalhe do cliente ou é apenas o endpoint API? → A: Incluir página de detalhe em `/clientes/[id]` com dados, métricas e histórico de serviços
- Q: `service_history` inclui apenas agendamentos "Finalizado" ou outros status também? → A: Apenas status "Finalizado" — somente serviços efetivamente realizados

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Visualizar Perfil Completo de um Cliente (Priority: P1)

A recepcionista ou admin precisa visualizar os dados detalhados de um cliente específico: informações de contato, preferências, métricas de consumo (total de atendimentos, valor gasto, último atendimento) e o histórico de serviços efetivamente realizados. A visualização ocorre em uma página dedicada `/clientes/[id]`, acessível a partir da listagem de clientes.

**Why this priority**: Sem o perfil detalhado, a recepcionista não tem contexto sobre o histórico do cliente — essencial para oferecer serviços alinhados às preferências e verificar serviços frequentes.

**Independent Test**: `GET /api/customers/:id` com `id` válido retorna 200 com objeto contendo dados do cliente, métricas agregadas e array `service_history` contendo apenas atendimentos finalizados.

**Acceptance Scenarios**:

1. **Given** usuário autenticado como admin ou receptionist, **When** envia GET com `id` válido de cliente do próprio salão, **Then** recebe 200 com objeto completo: `id`, `name`, `email`, `phone`, `preferences`, `total_appointments`, `total_spent`, `last_appointment`, `service_history`, `created_at`
2. **Given** usuário autenticado, **When** envia GET com `id` de cliente que não existe no salão, **Then** recebe 404 com código `not_found`
3. **Given** usuário autenticado, **When** envia GET com `id` de cliente de outro salão, **Then** recebe 404 (isolamento multi-tenant — não expõe que o cliente existe em outro salão)
4. **Given** usuário autenticado, **When** envia GET com `id` de cliente soft-deleted, **Then** recebe 404
5. **Given** usuário autenticado, **When** envia GET com `id` inválido (não-uuid), **Then** recebe 400 com código `validation_error`
6. **Given** usuário não autenticado, **When** envia GET /api/customers/:id, **Then** recebe 401
7. **Given** usuário autenticado com role não autorizado, **When** envia GET, **Then** recebe 403
8. **Given** cliente sem nenhum agendamento finalizado, **When** busca seu perfil, **Then** recebe 200 com `service_history: []`, `total_appointments: 0`, `total_spent: 0`
9. **Given** recepcionista na página `/clientes`, **When** clica no nome de um cliente, **Then** navega para `/clientes/[id]` exibindo perfil completo com histórico de atendimentos finalizados

---

### Edge Cases

- `id` não-uuid no path → 400 `validation_error`
- Cliente com `deleted_at` preenchido → 404
- Cliente de outro salão → 404 (sem vazar existência)
- Cliente sem agendamentos finalizados → `service_history: []`, `total_appointments: 0`, `total_spent: 0.00`, `last_appointment: null`
- Serviço ou funcionário referenciado no histórico foi removido → exibir o nome como registrado no momento do agendamento (sem quebrar a resposta)
- Cliente com muitos atendimentos → retornar os 50 finalizados mais recentes em `service_history`, ordenados por data decrescente
- Agendamentos cancelados ou futuros → não aparecem em `service_history`

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE retornar os dados do cliente identificado pelo `id` no path, verificando que pertence ao salão do usuário autenticado
- **FR-002**: O sistema DEVE retornar 404 com código `not_found` quando o cliente não existe, pertence a outro salão, ou está soft-deleted
- **FR-003**: O sistema DEVE retornar 400 com código `validation_error` quando o `id` não for um UUID válido
- **FR-004**: O sistema DEVE retornar as métricas agregadas do cliente: `total_appointments` (total de agendamentos não-deletados), `total_spent` (soma dos tickets pagos, em reais), `last_appointment` (data e hora do último atendimento finalizado)
- **FR-005**: O sistema DEVE retornar o array `service_history` com os atendimentos com status "Finalizado" do cliente, limitado aos 50 mais recentes, ordenados por data decrescente
- **FR-006**: Cada entrada de `service_history` DEVE conter: identificador do atendimento, nome do serviço, nome do funcionário, data/hora, valor cobrado (em reais) e status "Finalizado"
- **FR-007**: O sistema DEVE retornar 401 para requisições sem autenticação válida
- **FR-008**: O sistema DEVE retornar 403 para usuários com roles não autorizados
- **FR-009**: `total_spent` DEVE somar apenas os tickets marcados como pagos e não-deletados
- **FR-010**: `service_history` DEVE incluir apenas agendamentos com status "Finalizado" e não-deletados
- **FR-011**: A interface DEVE exibir uma página de detalhe em `/clientes/[id]` com os dados do cliente, métricas e lista de atendimentos finalizados, navegável a partir da listagem de clientes

### Key Entities

- **Customer**: cliente identificado pelo `id`; campos base: `id`, `name`, `email`, `phone`, `preferences`, `created_at`
- **CustomerMetrics**: métricas calculadas: `total_appointments`, `total_spent` (float, reais), `last_appointment` (ISO 8601 ou null)
- **ServiceHistoryEntry**: registro de atendimento finalizado; campos: `id`, `service_name`, `employee_name`, `date`, `price` (float, reais), `status` (sempre "Finalizado")
- **Path Parameter**: `id` (uuid) — identifica o cliente a buscar

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A busca do perfil completo é concluída em menos de 1,5 segundos em condições normais
- **SC-002**: 100% das tentativas de acessar cliente de outro salão retornam 404 (sem vazar dados)
- **SC-003**: `total_spent` reflete exclusivamente tickets pagos e não-deletados em 100% das respostas
- **SC-004**: `service_history` nunca retorna mais de 50 entradas e contém apenas atendimentos finalizados em 100% das respostas
- **SC-005**: Clientes sem agendamentos finalizados retornam `service_history: []` e totais zerados em 100% dos casos
- **SC-006**: A navegação da lista de clientes para o perfil detalhado ocorre sem recarregar a página completa

## Assumptions

- Roles autorizados: `admin` e `receptionist`
- O `id` no path é uuid — validado antes da query ao banco
- `total_spent` é retornado em reais (float, 2 casas decimais), convertido de centavos inteiros armazenados no banco
- `service_history` inclui apenas agendamentos com status "Finalizado" e não-deletados; cancelados e futuros são excluídos
- `service_history` é limitado a 50 entradas mais recentes; não há paginação para o histórico nesta versão
- O nome do serviço (`service_name`) e do funcionário (`employee_name`) são recuperados das tabelas de agendamentos/serviços; se o serviço ou funcionário foi removido, o nome disponível no momento do agendamento é exibido
- `total_appointments` conta todos os agendamentos não-deletados independentemente de status
