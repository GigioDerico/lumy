# Feature Specification: Agendamentos do Dia

**Feature Branch**: `005-appointments-today`  
**Created**: 2026-04-20  
**Status**: Draft  
**Input**: Função #7 — GET /api/appointments/today (admin ou staff)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar Agenda do Dia (Priority: P1)

Um administrador ou colaborador acessa a lista de agendamentos do dia corrente para visualizar quem vai atender, quais serviços estão marcados e o horário de cada compromisso, organizando o fluxo operacional da jornada.

**Why this priority**: É a consulta operacional mais frequente do salão — toda a equipe precisa saber sua agenda diária para se preparar.

**Independent Test**: Acessar o endpoint autenticado com admin ou colaborador → receber lista de agendamentos do dia com cliente, serviço, colaborador, horário e status.

**Acceptance Scenarios**:

1. **Given** um admin autenticado, **When** acessa GET /api/appointments/today sem filtros, **Then** recebe todos os agendamentos do dia ordenados por horário de início.
2. **Given** um colaborador autenticado, **When** acessa GET /api/appointments/today sem filtros, **Then** recebe os agendamentos do dia do salão (mesma visão do admin).
3. **Given** nenhum agendamento para o dia, **When** qualquer usuário autenticado consulta, **Then** recebe `{ "count": 0, "appointments": [] }`.
4. **Given** um usuário não autenticado, **When** tenta acessar o endpoint, **Then** recebe erro 401.

---

### User Story 2 - Filtrar por Colaborador (Priority: P2)

Um administrador ou gerente de recepção precisa visualizar apenas os agendamentos de um colaborador específico para montar o briefing individual do dia ou resolver conflitos de agenda.

**Why this priority**: Operação comum na recepção; reduz o ruído visual em salões com múltiplos profissionais.

**Independent Test**: Passar `?employee_id=<uuid>` → receber apenas agendamentos do colaborador indicado no dia atual.

**Acceptance Scenarios**:

1. **Given** agendamentos de múltiplos colaboradores no dia, **When** o usuário filtra por `employee_id` válido, **Then** a resposta contém somente agendamentos daquele colaborador.
2. **Given** um `employee_id` sem agendamentos hoje, **When** o usuário aplica o filtro, **Then** recebe `{ "count": 0, "appointments": [] }`.
3. **Given** um `employee_id` que não pertence ao salão, **When** o usuário aplica o filtro, **Then** recebe `{ "count": 0, "appointments": [] }` (sem vazar dados de outros salões).

---

### User Story 3 - Filtrar por Status (Priority: P2)

A recepção quer visualizar apenas os agendamentos pendentes de confirmação ou apenas os já finalizados para priorizar ações operacionais (ligar para confirmar, emitir comanda, etc.).

**Why this priority**: Agiliza triagem operacional sem precisar varrer toda a lista.

**Independent Test**: Passar `?status=Pendente` → receber somente agendamentos com status `Pendente` do dia.

**Acceptance Scenarios**:

1. **Given** agendamentos com status variados no dia, **When** o usuário filtra por `status=Confirmado`, **Then** recebe somente os confirmados.
2. **Given** filtros `employee_id` e `status` combinados, **When** o usuário aplica ambos, **Then** a resposta aplica interseção dos dois filtros.
3. **Given** um valor de status inválido (ex.: `status=Foo`), **When** o usuário filtra, **Then** recebe 400 Bad Request com mensagem descritiva.

---

### Edge Cases

- O que acontece se `employee_id` for um UUID com formato inválido?
- Como o sistema determina "hoje" para salões em fuso diferente do servidor — usa UTC-3 (Brasília) fixo.
- O que ocorre se o banco estiver indisponível → retorna 500 sem dados parciais.
- Agendamentos soft-deleted (`deleted_at IS NOT NULL`) não aparecem na listagem.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sistema DEVE permitir acesso ao endpoint para usuários autenticados com papel `admin` ou `staff` (colaboradores) do mesmo salão.
- **FR-002**: Sistema DEVE retornar todos os agendamentos do dia corrente (horário de Brasília, UTC-3) do salão do usuário autenticado, ordenados por `start_time` ascendente.
- **FR-003**: Sistema DEVE incluir em cada agendamento os dados do cliente (id, nome, telefone), do serviço (id, nome, duração em minutos, preço), do colaborador (id, nome), horários de início e fim, e status.
- **FR-004**: Sistema DEVE aceitar o parâmetro opcional `employee_id` para filtrar agendamentos de um colaborador específico.
- **FR-005**: Sistema DEVE aceitar o parâmetro opcional `status` para filtrar agendamentos por status (`Confirmado`, `Pendente`, `Finalizado`, `Cancelado`).
- **FR-006**: Sistema DEVE permitir combinação simultânea dos filtros `employee_id` e `status`.
- **FR-007**: Sistema DEVE retornar 400 para valores de `status` não reconhecidos.
- **FR-008**: Sistema DEVE retornar 400 para `employee_id` com formato de UUID inválido.
- **FR-009**: Sistema DEVE retornar 401 para requisições sem autenticação válida.
- **FR-010**: Sistema DEVE retornar 403 para usuários autenticados sem papel `admin` ou `staff`.
- **FR-011**: Sistema DEVE excluir agendamentos deletados logicamente (`deleted_at IS NOT NULL`) de todos os resultados.
- **FR-012**: Sistema DEVE garantir que o filtro `employee_id` respeite o isolamento por salão — nunca retorna agendamentos de outro salão.
- **FR-013**: Resposta DEVE incluir o campo `count` com o total de agendamentos retornados após aplicação dos filtros.
- **FR-014**: Valores de `price` do serviço DEVEM ser retornados em reais (conversão de centavos para reais feita pelo sistema).
- **FR-015**: A página `agenda/page.tsx` DEVE exibir a lista completa de agendamentos do dia sem controles de filtro interativos — os parâmetros `employee_id` e `status` existem na API mas não são expostos como UI controls nesta versão.

### Key Entities

- **Appointment**: Agendamento; possui `start_time`, `end_time`, `status`, `salon_id`, `customer_id`, `service_id`, `employee_id`, `deleted_at`.
- **Customer**: Cliente do agendamento; possui `id`, `name`, `phone`, `salon_id`.
- **Service**: Serviço agendado; possui `id`, `name`, `duration_minutes`, `price` (centavos), `salon_id`.
- **Employee**: Colaborador responsável; possui `id`, `name`, `salon_id`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Usuários autorizados recebem a lista completa de agendamentos do dia em uma única requisição, sem precisar fazer chamadas adicionais.
- **SC-002**: A listagem exibe os agendamentos ordenados cronologicamente, permitindo que a equipe planeje a jornada sem reordenação manual.
- **SC-003**: O filtro por colaborador reduz a lista ao subconjunto correto sem exibir agendamentos de outros profissionais do salão.
- **SC-004**: O filtro por status retorna somente agendamentos no estado solicitado, sem entradas de outros estados.
- **SC-005**: Usuários não autorizados (sem auth ou sem papel adequado) não têm acesso a nenhum dado de agendamento.
- **SC-006**: Agendamentos de outros salões nunca aparecem na resposta, independentemente dos filtros aplicados.

## Clarifications

### Session 2026-04-20

- Q: A página Agenda deve ter controles de filtro interativos (dropdowns de employee_id e status) ou exibir a lista completa sem filtros na UI? → A: Lista completa sem filtros na UI — a página exibe todos os agendamentos do dia; filtros interativos são escopo de feature futura.

---

## Assumptions

- "Hoje" é calculado com base no fuso horário de Brasília (UTC-3, fixo — Brasil aboliu horário de verão em 2019).
- O papel `staff` equivale ao papel de colaborador/profissional (`professional` no sistema) — inclui recepcionistas e profissionais.
- O `employee_id` nos filtros é um UUID; formato inválido retorna 400.
- O campo `price` do serviço é armazenado em centavos no banco e convertido para reais (float) na resposta.
- Agendamentos cancelados aparecem na listagem quando não filtrados, pois a recepção pode precisar visualizá-los.
- As dependências Funções #1–5 (auth/profiles) e #24–30 (employees/services/customers) devem existir no banco antes do deploy.
- Não há paginação neste endpoint — todos os agendamentos do dia são retornados (volume esperado: até ~100 por dia por salão).
