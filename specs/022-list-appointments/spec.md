# Feature Specification: Listar Agendamentos

**Feature Branch**: `022-list-appointments`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #24 — GET /api/appointments

## Clarifications

### Session 2026-04-22

- Q: Quais perfis têm acesso à listagem de agendamentos? → A: Admin e recepcionista veem todos os agendamentos do salão; funcionário vê apenas os próprios agendamentos (filtro automático por `employee_id`).
- Q: A tabela `appointments` já existe com todas as colunas necessárias? → A: É uma stub — precisa de migrations para adicionar as colunas da response (`start_time`, `end_time`, `status`, `notes`, `customer_id`, `service_id`, `employee_id`, `deleted_at`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visualizar Lista de Agendamentos do Salão (Priority: P1)

O administrador e o recepcionista precisam visualizar todos os agendamentos do salão de forma paginada, com informações completas sobre o cliente, o serviço e o funcionário responsável, para gerenciar a agenda do dia e o histórico de atendimentos. O funcionário autenticado visualiza apenas seus próprios agendamentos.

**Why this priority**: A listagem de agendamentos é a funcionalidade central da operação diária do salão. Sem ela, não é possível saber quem tem atendimento, com qual funcionário e para qual serviço.

**Independent Test**: Um administrador autenticado consegue chamar o endpoint sem filtros e receber a lista paginada com os primeiros 20 agendamentos, incluindo dados de cliente, serviço e funcionário de cada um.

**Acceptance Scenarios**:

1. **Given** que o administrador está autenticado, **When** ele solicita a lista sem filtros, **Then** o sistema retorna todos os agendamentos do salão com paginação (página 1, limite 20) e o total de registros.
2. **Given** que o recepcionista está autenticado, **When** ele solicita a lista, **Then** o sistema retorna todos os agendamentos do salão normalmente.
3. **Given** que um funcionário está autenticado, **When** ele solicita a lista, **Then** o sistema retorna apenas os agendamentos em que ele é o funcionário responsável (filtro automático).
4. **Given** que o salão não tem agendamentos, **When** o usuário solicita a lista, **Then** o sistema retorna lista vazia com `total: 0`.
5. **Given** que o usuário solicita a página 2, **When** existem mais de 20 agendamentos, **Then** o sistema retorna os próximos 20 agendamentos ordenados por horário de início decrescente.
6. **Given** que o usuário não está autenticado, **When** tenta acessar a lista, **Then** o sistema retorna erro de não autorizado.
7. **Given** que um usuário sem perfil válido tenta acessar, **When** a requisição é processada, **Then** o sistema retorna erro de não autorizado.

---

### User Story 2 - Filtrar Agendamentos por Data (Priority: P2)

O recepcionista e o administrador precisam visualizar apenas os agendamentos de um dia específico para gerenciar a agenda do dia — saber quem vai atender, em que horário e com qual serviço.

**Why this priority**: O filtro por data é o filtro mais utilizado na operação diária. A agenda do dia é a visão mais importante para a equipe do salão.

**Independent Test**: Passando `date=2026-04-19`, o sistema retorna apenas agendamentos cujo horário de início cai nessa data, independentemente de outros filtros.

**Acceptance Scenarios**:

1. **Given** que o usuário informa `date=2026-04-19`, **When** a requisição é processada, **Then** apenas agendamentos do dia 19/04/2026 são retornados.
2. **Given** que o usuário informa uma data sem agendamentos cadastrados, **When** a requisição é processada, **Then** o sistema retorna lista vazia com `total: 0`.
3. **Given** que o usuário informa um formato de data inválido (ex: `date=19-04-2026`), **When** a requisição é processada, **Then** o sistema retorna erro de validação.

---

### User Story 3 - Filtrar por Funcionário, Cliente ou Status (Priority: P3)

O administrador precisa filtrar agendamentos por funcionário, cliente ou status para analisar a produtividade de um profissional específico, o histórico de um cliente ou acompanhar agendamentos pendentes de confirmação.

**Why this priority**: Filtros adicionais são importantes para gestão e relatórios, mas não bloqueiam a operação diária que já funciona com o filtro de data.

**Independent Test**: Passando `employee_id=3`, o sistema retorna apenas agendamentos do funcionário 3; passando `status=Confirmado`, retorna apenas os confirmados. Filtros podem ser combinados.

**Acceptance Scenarios**:

1. **Given** que o usuário informa `employee_id=3`, **When** a requisição é processada, **Then** apenas agendamentos do funcionário 3 são retornados.
2. **Given** que o usuário informa `customer_id=10`, **When** a requisição é processada, **Then** apenas agendamentos do cliente 10 são retornados.
3. **Given** que o usuário informa `status=Confirmado`, **When** a requisição é processada, **Then** apenas agendamentos com esse status são retornados.
4. **Given** que o usuário combina `date=2026-04-19&employee_id=3`, **When** a requisição é processada, **Then** apenas agendamentos do funcionário 3 naquele dia são retornados.
5. **Given** que o usuário informa `employee_id` de um funcionário de outro salão, **When** a requisição é processada, **Then** o sistema retorna lista vazia (isolamento multi-tenant).
6. **Given** que um funcionário tenta filtrar por `employee_id` diferente do seu, **When** a requisição é processada, **Then** o filtro é ignorado e o sistema aplica automaticamente o filtro pelo seu próprio id.

---

### Edge Cases

- Número de página inválido (zero, negativo, não-inteiro) → retorna erro de validação.
- Filtros combinados sem resultados → lista vazia com `total: 0`.
- Agendamento com exclusão lógica (`deleted_at` preenchido) → excluído silenciosamente da listagem.
- `employee_id` ou `customer_id` de outro salão → lista vazia (sem vazar dados entre salões).
- Paginação além do último item (page muito alta) → lista vazia; `total` reflete o total real com os filtros aplicados.
- Campo `price` em centavos inteiros (15000 = R$ 150,00).
- Funcionário sem agendamentos → lista vazia com `total: 0`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Usuários autenticados com perfil de administrador ou recepcionista veem todos os agendamentos do salão; funcionários autenticados veem apenas os próprios agendamentos (filtro automático por `employee_id`); outros perfis recebem erro de permissão.
- **FR-002**: A listagem retorna apenas agendamentos ativos (não excluídos logicamente) do salão do usuário autenticado — isolamento multi-tenant garantido.
- **FR-003**: Cada agendamento na resposta inclui: id, cliente (id, nome, telefone), serviço (id, nome, preço em centavos, duração em minutos), funcionário (id, nome), horário de início, horário de fim, status, observações e data de criação.
- **FR-004**: A listagem é paginada com limite fixo de 20 itens por página e ordenada por horário de início decrescente.
- **FR-005**: O parâmetro `date` (formato YYYY-MM-DD) filtra agendamentos pelo dia do horário de início; formato inválido retorna erro de validação.
- **FR-006**: Os parâmetros `employee_id`, `customer_id` e `status` são opcionais e podem ser combinados entre si e com `date`; para funcionários, o filtro `employee_id` é sempre sobrescrito pelo seu próprio id.
- **FR-007**: A resposta inclui `page`, `limit`, `total` (total de registros correspondentes aos filtros) e o array `appointments`.
- **FR-008**: O campo `price` é retornado em centavos inteiros; `duration_minutes` é um inteiro positivo.

### Key Entities

- **Agendamento (Appointment)**: Atendimento agendado no salão. Possui horário de início e fim, status, observações e vínculos com cliente, serviço e funcionário. Identificado por id inteiro público. Excluído logicamente via `deleted_at`.
- **Cliente (Customer)**: Retornado embutido no agendamento com id, nome e telefone.
- **Serviço (Service)**: Retornado embutido com id, nome, preço (centavos) e duração em minutos.
- **Funcionário (Employee)**: Retornado embutido com id e nome.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A listagem de agendamentos é carregada em menos de 1,5 segundos em condições normais de operação.
- **SC-002**: 100% das tentativas de acesso por usuários não autenticados ou sem perfil válido são bloqueadas.
- **SC-003**: 100% das tentativas de acesso a dados de outro salão retornam lista vazia — nenhum dado vaza entre salões.
- **SC-004**: Filtros combinados retornam resultados corretos em 100% dos casos testados.
- **SC-005**: A agenda do dia filtrada por `date` reflete com precisão todos os atendimentos agendados para aquele dia.
- **SC-006**: Funcionários nunca visualizam agendamentos de outros funcionários — isolamento de dados por papel garantido em 100% dos casos.

## Assumptions

- O `id` retornado é o `public_id` integer do agendamento (padrão do projeto).
- `employee_id` e `customer_id` nos filtros são os `public_id` inteiros dos respectivos registros.
- Os valores válidos de `status` são: "Confirmado", "Pendente", "Cancelado", "Concluído".
- O campo `price` é armazenado e retornado em centavos inteiros.
- Agendamentos com `deleted_at` preenchido nunca aparecem na listagem.
- A tabela `appointments` existe como stub no banco de dados e precisará de migrations para adicionar as colunas: `start_time timestamptz`, `end_time timestamptz`, `status text`, `notes text`, `customer_id uuid`, `service_id uuid`, `employee_id uuid`, `deleted_at timestamptz` — seguindo o padrão do projeto para tabelas stub.
- O limite de paginação é fixo em 20 itens; não configurável pelo cliente nesta versão.
- Agendamentos são ordenados por `start_time DESC`.
- Recepcionistas têm acesso de leitura à listagem completa do salão (não apenas administradores).
- Funcionários autenticados têm acesso apenas aos seus próprios agendamentos; o filtro automático usa o `employee_id` vinculado ao perfil do usuário logado.
- A query usa JOINs com `customers`, `services` e `employees` — todos os agendamentos têm esses vínculos obrigatórios.
