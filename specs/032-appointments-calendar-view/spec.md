# Feature Specification: Visualização de Agenda em Lista e Calendário

**Feature Branch**: `032-appointments-calendar-view`  
**Created**: 2026-04-23  
**Status**: Draft  
**Input**: User description: "vamos implementar nos agendamentos, vamos incluir a visualização de calendário, o usuário pode ter a opção de lista e calendário. o calendário pode ser visualizado mês, semana e dia"

## Clarifications

### Session 2026-04-23

- Q: No calendário, clicar em horário/dia vazio deve abrir criação rápida? → A: Não. Nesta feature o calendário é apenas para visualizar, navegar e abrir detalhes de agendamentos já existentes.
- Q: Qual deve ser a visão padrão do calendário? → A: Reabrir na última visão usada (Mês/Semana/Dia), com padrão Semana no primeiro acesso.
- Q: Quais status de agendamento devem aparecer no calendário? → A: Exibir todos os agendamentos não deletados, com diferenciação visual por status, incluindo cancelados.
- Q: Qual deve ser o primeiro dia da semana na visão semanal? → A: Segunda-feira.
- Q: Qual timezone deve ser usado para renderização da agenda? → A: Timezone fixo da operação (`America/Sao_Paulo`) para toda a agenda.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Alternar entre Lista e Calendário (Priority: P1)

Como usuário da agenda, quero escolher entre visualização em lista e em calendário para acompanhar os agendamentos no formato mais adequado para minha rotina.

**Why this priority**: Sem alternância de visualização, a necessidade principal da feature não é atendida.

**Independent Test**: Em "Agendamentos", alternar entre "Lista" e "Calendário" e validar que os mesmos agendamentos continuam acessíveis nos dois modos.

**Acceptance Scenarios**:

1. **Given** que estou na tela de agendamentos, **When** seleciono o modo "Calendário", **Then** a tela muda para o calendário com os agendamentos no período atual.
2. **Given** que estou no modo calendário, **When** seleciono o modo "Lista", **Then** a tela volta para a listagem mantendo o contexto de filtros/período aplicável.
3. **Given** que recarrego a página após escolher um modo, **When** a tela é exibida novamente, **Then** o sistema mantém o último modo de visualização usado pelo usuário.
4. **Given** que o usuário acessa calendário pela primeira vez, **When** nenhum histórico de preferência existir, **Then** o sistema abre por padrão na visão "Semana".

---

### User Story 2 - Navegar no Calendário por Mês, Semana e Dia (Priority: P1)

Como usuário da agenda, quero visualizar os agendamentos em mês, semana e dia para planejar capacidade, ocupação e detalhes operacionais com diferentes níveis de granularidade.

**Why this priority**: Os três modos de calendário são requisito central da solicitação e impactam diretamente o uso diário da agenda.

**Independent Test**: No modo calendário, alternar entre "Mês", "Semana" e "Dia" e validar que os agendamentos exibidos correspondem ao período selecionado.

**Acceptance Scenarios**:

1. **Given** que estou no modo calendário, **When** seleciono a visualização "Mês", **Then** vejo os agendamentos distribuídos por dias do mês exibido.
2. **Given** que estou no modo calendário, **When** seleciono a visualização "Semana", **Then** vejo os agendamentos dos dias da semana ativa.
3. **Given** que estou no modo calendário, **When** seleciono a visualização "Dia", **Then** vejo os agendamentos do dia ativo em ordem temporal.
4. **Given** que navego para próximo/anterior período, **When** a navegação é concluída, **Then** o calendário atualiza os agendamentos de acordo com o período exibido.
5. **Given** que estou na visualização "Semana", **When** a grade semanal é exibida, **Then** a semana inicia na segunda-feira.

---

### User Story 3 - Manter Consistência de Dados e Ações da Agenda (Priority: P2)

Como usuário, quero que os dados e ações de agendamento se mantenham consistentes entre lista e calendário para não perder produtividade ao trocar de visualização.

**Why this priority**: A confiabilidade entre os modos evita divergências operacionais e retrabalho.

**Independent Test**: Comparar um mesmo período em lista e calendário e validar equivalência de registros e status, incluindo cenários sem agendamento.

**Acceptance Scenarios**:

1. **Given** um período com agendamentos, **When** comparo lista e calendário para o mesmo intervalo, **Then** encontro o mesmo conjunto de agendamentos não deletados.
2. **Given** um período sem agendamentos, **When** visualizo em lista ou calendário, **Then** o sistema exibe estado vazio claro sem erro.
3. **Given** um agendamento exibido no calendário, **When** aciono sua interação padrão de detalhes, **Then** o comportamento é equivalente ao já adotado na lista de agendamentos.
4. **Given** agendamentos com status diferentes no mesmo período, **When** visualizo o calendário, **Then** todos os agendamentos não deletados são exibidos com diferenciação visual por status.

### Edge Cases

- Dois ou mais agendamentos no mesmo horário devem continuar visíveis sem ocultar registros.
- Agendamentos que atravessam mudança de dia devem aparecer no período correto conforme data/hora cadastrada.
- Períodos sem nenhum agendamento devem exibir estado vazio orientativo em lista e calendário.
- Navegação rápida entre períodos (anterior/próximo/hoje) não deve apresentar registros duplicados ou desatualizados.
- Troca de modo com filtros ativos não deve limpar filtros sem ação explícita do usuário.
- Clique em célula vazia do calendário não deve iniciar fluxo de criação nesta entrega.
- Agendamento cancelado deve permanecer visível no calendário com diferenciação visual de status.
- Exibição da agenda deve manter horários consistentes no timezone fixo da operação (`America/Sao_Paulo`).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST oferecer duas opções de visualização na tela de agendamentos: `Lista` e `Calendário`.
- **FR-002**: O sistema MUST permitir alternar entre `Lista` e `Calendário` sem sair da tela de agendamentos.
- **FR-003**: O sistema MUST disponibilizar no modo `Calendário` as visões `Mês`, `Semana` e `Dia`.
- **FR-004**: O sistema MUST atualizar os agendamentos exibidos conforme o período da visão ativa (mês, semana ou dia).
- **FR-005**: O sistema MUST permitir navegar entre períodos anterior, atual e próximo dentro de cada visão do calendário.
- **FR-006**: O sistema MUST apresentar os mesmos agendamentos válidos do período selecionado em lista e calendário, respeitando regras atuais de visibilidade da agenda.
- **FR-007**: O sistema MUST manter estado vazio explícito quando não houver agendamentos no período selecionado.
- **FR-008**: O sistema MUST preservar o contexto do usuário ao alternar visualização, incluindo período atualmente em foco e filtros aplicáveis.
- **FR-009**: O sistema MUST manter no calendário o mesmo comportamento padrão de acesso a detalhes de agendamento já adotado na lista.
- **FR-010**: O sistema MUST manter o último modo de visualização escolhido pelo usuário para uso posterior.
- **FR-010A**: No modo calendário, o sistema MUST manter a última granularidade utilizada (`Mês`, `Semana` ou `Dia`) para uso posterior.
- **FR-010B**: No primeiro acesso ao calendário sem preferência anterior, o sistema MUST iniciar na visão `Semana`.
- **FR-011**: A funcionalidade MUST permanecer disponível apenas para usuários autenticados com acesso ao módulo de agendamentos.
- **FR-012**: Nesta entrega, o modo calendário MUST NOT iniciar criação de agendamento por clique em dia/horário vazio.
- **FR-013**: O modo calendário MUST exibir todos os agendamentos não deletados do período, incluindo cancelados.
- **FR-014**: O modo calendário MUST diferenciar visualmente os agendamentos por status.
- **FR-015**: Na visão `Semana`, o sistema MUST iniciar a semana na segunda-feira.
- **FR-016**: Lista e calendário MUST renderizar data/hora de agendamentos no timezone fixo da operação (`America/Sao_Paulo`), independentemente do timezone do dispositivo do usuário.

### Key Entities *(include if feature involves data)*

- **Agendamento**: compromisso com cliente, serviço, profissional, data/hora e status operacional.
- **Modo de Visualização da Agenda**: preferência de interface entre `Lista` e `Calendário`.
- **Granularidade de Calendário**: forma de leitura temporal (`Mês`, `Semana`, `Dia`) aplicada ao mesmo conjunto de agendamentos.
- **Período em Foco**: intervalo temporal ativo que determina quais agendamentos são exibidos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% dos usuários com acesso ao módulo conseguem alternar entre `Lista` e `Calendário` sem erro bloqueante.
- **SC-002**: 100% das visões `Mês`, `Semana` e `Dia` exibem agendamentos compatíveis com o período selecionado.
- **SC-003**: Em validação funcional, divergência entre registros mostrados na lista e no calendário para o mesmo período fica em no máximo 1%.
- **SC-004**: Pelo menos 95% das navegações entre períodos do calendário concluem com atualização correta dos dados em até 2 segundos.

## Assumptions

- A base de dados de agendamentos existente continuará sendo a fonte única para lista e calendário.
- O escopo desta feature é a tela de `Agendamentos`; não inclui criação de novos fluxos fora desse módulo.
- Regras de permissão e autenticação já existentes no módulo de agenda permanecem válidas.
- A interação de abrir detalhes de agendamento já existente será reutilizada no modo calendário.
- Feriados, bloqueios de agenda e outras regras avançadas de disponibilidade não são parte desta entrega, salvo comportamentos já existentes.
- O timezone operacional da agenda nesta entrega é fixo em `America/Sao_Paulo`.
