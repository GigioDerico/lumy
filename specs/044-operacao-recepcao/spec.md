# Feature Specification: Operação de Recepção

**Feature Branch**: `044-operacao-recepcao`  
**Created**: 2026-04-26  
**Status**: Draft (atualizado com requisitos de comandas)  
**Input**: User description: "🏪 SEÇÃO: RECEPÇÃO (Funções #41-42) — #41 Tela de Recepção GET /api/operacao/recepcao; #42 Registrar Chegada de Cliente POST /api/operacao/recepcao/chegada"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visualizar Tela Operacional de Recepção (Priority: P1)

Um usuário de recepção ou admin acessa a tela de recepção e visualiza os atendimentos relevantes do dia em uma visão operacional: clientes esperados, horários, status, profissional, serviço e ações disponíveis. A tela deve ajudar a recepção a identificar rapidamente quem ainda não chegou, quem já chegou e qual próximo atendimento precisa de ação.

**Why this priority**: É a visão principal da seção Recepção. Sem ela, a recepção não tem contexto operacional para registrar chegadas ou acompanhar o fluxo do dia.

**Independent Test**: Chamar `GET /api/operacao/recepcao` autenticado como `admin` ou `receptionist` e validar que o retorno contém os atendimentos do dia do salão, agrupados/ordenados para uso na tela responsiva.

**Acceptance Scenarios**:

1. **Given** usuário `admin` ou `receptionist` autenticado, **When** chama `GET /api/operacao/recepcao`, **Then** recebe 200 com lista de atendimentos do dia do salão.
2. **Given** há agendamentos para hoje, **When** a tela carrega, **Then** cada item exibe cliente, telefone quando disponível, serviço, profissional, horário e status operacional. Atendimentos `Finalizados` ou `Cancelados` DEVEM ter visual diferenciado.
3. **Given** não há agendamentos para hoje, **When** a tela carrega, **Then** recebe 200 com lista vazia e totais zerados, sem erro.
4. **Given** usuário sem autenticação, **When** chama o endpoint, **Then** recebe 401 `unauthorized`.
5. **Given** usuário autenticado sem permissão, **When** chama o endpoint, **Then** recebe 403 `forbidden`.

---

### User Story 2 - Registrar Chegada de Cliente (Priority: P1)

A recepção registra a chegada de um cliente a partir do item da agenda ou card operacional. O sistema atualiza o status operacional do atendimento para chegada registrada e retorna dados suficientes para atualizar a UI imediatamente, com feedback em toast.

**Why this priority**: Registrar chegada é a ação central da recepção e desbloqueia o fluxo de atendimento dentro do salão.

**Independent Test**: Chamar `POST /api/operacao/recepcao/chegada` com um atendimento válido do dia e validar que o status operacional passa para chegada registrada e a resposta permite exibir confirmação.

**Acceptance Scenarios**:

1. **Given** atendimento de hoje ainda sem chegada registrada, **When** recepção envia `appointment_id`, **Then** recebe 200 com status atualizado e timestamp da chegada.
2. **Given** atendimento já com chegada registrada, **When** recepção tenta registrar novamente, **Then** a operação é idempotente ou retorna conflito controlado sem duplicar o evento.
3. **Given** atendimento inexistente, soft-deletado ou de outro salão, **When** a chegada é solicitada, **Then** recebe 404 `appointment_not_found`.
4. **Given** atendimento cancelado, **When** a chegada é solicitada, **Then** recebe erro de estado inválido sem alteração.
5. **Given** registro bem-sucedido, **When** a UI recebe a resposta, **Then** exibe toast de confirmação e atualiza o card/lista sem recarregar a página.

---

### User Story 3 - Gerenciar Status das Comandas (Priority: P1)

A recepção visualiza e altera o status operacional das comandas abertas (ex: "Em aberto", "Em atendimento", "Aguardando pagamento", "Finalizada", "Cancelada"). Cada mudança de status reflete imediatamente na lista de comandas e nos contadores resumidos.

**Why this priority**: O status da comanda é essencial para o fluxo operacional do salão. Sem ele, a recepção não consegue acompanhar em qual etapa cada cliente está.

**Independent Test**: Abrir `/recepcao`, identificar uma comanda em aberto e alterar seu status via ação inline. Verificar que o card da comanda atualiza sem recarregar a página e os contadores refletem a mudança.

**Acceptance Scenarios**:

1. **Given** uma comanda em aberto, **When** a recepção altera o status para "Em atendimento", **Then** o card exibe o novo status e o contador de "Em atendimento" incrementa.
2. **Given** uma comanda com status alterado, **When** a recepção muda para "Finalizada", **Then** a comanda sai da lista de comandas abertas e aparece no histórico do dia.
3. **Given** uma comanda cancelada, **When** a recepção tenta reabrir, **Then** a operação é permitida apenas com confirmação explícita.
4. **Given** múltiplas comandas com status diferentes, **When** a tela carrega, **Then** os cards agrupam ou destacam visualmente cada status.

---

### User Story 4 - Contadores Unificados (Agendamentos + Comandas) (Priority: P1)

Os cards de contagem na tela de recepção somam tanto os agendamentos quanto as comandas abertas do dia, fornecendo uma visão unificada do fluxo operacional.

**Why this priority**: A recepção trabalha com dois fluxos — agendados e walk-ins (comandas sem agendamento). Sem contadores unificados, ela não tem visão completa da ocupação do salão.

**Independent Test**: Carregar `/recepcao` com 3 agendamentos e 2 comandas abertas. Verificar que o card "Total" mostra 5.

**Acceptance Scenarios**:

1. **Given** 3 agendamentos e 2 comandas abertas para hoje, **When** a tela carrega, **Then** o contador "Total" exibe 5.
2. **Given** uma comanda é aberta sem agendamento, **When** a lista atualiza, **Then** o contador "Total" incrementa automaticamente.
3. **Given** uma comanda é finalizada, **When** o status muda, **Then** o contador "Em aberto" decrementa e "Finalizados" incrementa.

---

### User Story 5 - Bloqueio de Comanda Duplicada por Cliente (Priority: P1)

O sistema impede que a recepção abra uma nova comanda para um cliente que já possui comanda em aberto no dia, exibindo uma mensagem clara indicando que já existe comanda ativa.

**Why this priority**: Abrir comandas duplicadas para o mesmo cliente gera confusão operacional, pagamentos duplicados e retrabalho da recepção.

**Independent Test**: Tentar abrir comanda para cliente que já tem comanda em aberto. Validar que o dialog exibe mensagem de bloqueio e não permite prosseguir.

**Acceptance Scenarios**:

1. **Given** cliente "Maria" tem comanda em aberto, **When** recepção tenta abrir nova comanda para "Maria", **Then** o sistema bloqueia e exibe: "Maria já possui uma comanda em aberto (#123). Deseja visualizar?"
2. **Given** cliente não tem comanda em aberto, **When** recepção tenta abrir comanda, **Then** o fluxo prossegue normalmente.
3. **Given** comanda anterior foi finalizada ou cancelada, **When** recepção tenta abrir nova comanda para o mesmo cliente, **Then** o sistema permite normalmente.

---

### User Story 6 - Experiência Responsiva da Recepção (Priority: P2)

A tela de recepção adapta a apresentação conforme o dispositivo: cards empilhados em celular, lista em tablet e grid em desktop. A ação de registrar chegada permanece visível e acessível em todos os breakpoints.

**Why this priority**: A recepção pode operar em celular, tablet ou desktop. A tela precisa seguir o guia mobile-first do Lumy para não quebrar durante uso real no balcão.

**Independent Test**: Abrir a tela nos breakpoints 320px, 768px e 1024px+ e confirmar que a informação principal e o botão de chegada seguem acessíveis, sem overflow horizontal.

**Acceptance Scenarios**:

1. **Given** viewport de 320px, **When** a tela é renderizada, **Then** os atendimentos aparecem em cards de 1 coluna com botão de chegada em touch target de pelo menos 44x44px.
2. **Given** viewport de 768px, **When** a tela é renderizada, **Then** os atendimentos aparecem em lista ou layout de 2 colunas sem perda de informação essencial.
3. **Given** viewport de 1024px ou maior, **When** a tela é renderizada, **Then** os atendimentos aparecem em grid com melhor aproveitamento de espaço.

### Edge Cases

- O que acontece se o atendimento pertence a outro salão? Retorna 404 para evitar enumeração e vazamento multi-tenant.
- O que acontece se a chegada for registrada depois do horário agendado? A operação deve ser permitida e `arrived_at` deve registrar o horário real da ação.
- O que acontece se a chegada for registrada antes do horário agendado? A operação deve ser permitida, pois clientes podem chegar antes.
- O que acontece se o atendimento está cancelado? A operação deve ser recusada com erro de estado inválido.
- O que acontece se duas pessoas registram chegada ao mesmo tempo? A operação deve permanecer consistente, sem duplicar evento ou gerar estados divergentes.
- O que acontece se a UI estiver offline ou a requisição falhar? O botão deve indicar falha e permitir nova tentativa sem alterar estado local como sucesso.
- O que acontece se a recepção desfizer uma chegada registrada? O sistema DEVE permitir que `arrived_at` retorne a `NULL`, desde que o atendimento não esteja finalizado ou cancelado, e deve atualizar a UI imediatamente.
- O que acontece se a recepção tentar abrir comanda para cliente que já tem comanda em aberto? O sistema DEVE bloquear e informar a comanda existente.
- O que acontece se uma comanda for cancelada? O status deve mudar para `cancelada` e a comanda deve sair da lista de comandas abertas, mas permanecer no histórico do dia.
- O que acontece se uma comanda walk-in (sem agendamento) for aberta? Deve aparecer na lista de recepção com status inicial `em_aberto`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE expor `GET /api/operacao/recepcao` para retornar o estado operacional da recepção do dia.
- **FR-002**: O endpoint de tela DEVE exigir autenticação válida.
- **FR-003**: Apenas usuários com papel `admin` ou `receptionist` PODEM acessar a tela operacional de recepção.
- **FR-004**: O endpoint de tela DEVE retornar somente dados do `salon_id` do usuário autenticado.
- **FR-005**: O endpoint de tela DEVE considerar os atendimentos/agendamentos do dia corrente do salão, incluindo todos os status (`Confirmado`, `Pendente`, `Finalizado`, `Cancelado`).
- **FR-005b**: Atendimentos com status `Finalizado` ou `Cancelado` DEVEM ser exibidos com visual diferenciado (ex: opacidade reduzida, badge desabilitado) para não confundir com atendimentos ativos.
- **FR-005a**: Os atendimentos retornados DEVEM ser ordenados cronologicamente por `start_time` crescente (mais cedo primeiro).
- **FR-006**: Cada item retornado DEVE incluir identificador do atendimento, cliente, telefone quando disponível, serviço, profissional, horário de início, horário de fim e status operacional.
- **FR-007**: O endpoint de tela DEVE retornar contadores resumidos para a UI, incluindo total do dia, aguardando chegada, chegada registrada, em atendimento e finalizados quando essas informações existirem no modelo.
- **FR-008**: A resposta do endpoint de tela DEVE ser estável mesmo quando não houver atendimentos no dia.
- **FR-009**: O sistema DEVE expor `POST /api/operacao/recepcao/chegada` para registrar chegada de cliente.
- **FR-010**: O payload de chegada DEVE aceitar o identificador do atendimento/agendamento a ser marcado.
- **FR-011**: O endpoint de chegada DEVE validar que o atendimento existe, pertence ao salão do usuário autenticado, não está excluído e não está cancelado. Agendamentos com status `Pendente` DEVEM ser aceitos para registro de chegada.
- **FR-012**: O registro de chegada DEVE gravar data/hora real da ação (`arrived_at`) em UTC ou campo operacional equivalente.
- **FR-013**: O registro de chegada DEVE ser seguro contra chamadas concorrentes, sem duplicar evento de chegada.
- **FR-014**: O endpoint de chegada DEVE retornar dados suficientes para atualizar o card/lista imediatamente após sucesso.
- **FR-015**: A UI DEVE renderizar cards em mobile 320px, lista/2 colunas em tablet 768px e grid em desktop 1024px+.
- **FR-016**: A ação de registrar chegada DEVE ser apresentada como botão inline no item de atendimento.
- **FR-017**: Após sucesso no registro de chegada, a UI DEVE exibir toast de confirmação.
- **FR-018**: Requisições sem autenticação DEVEM retornar 401.
- **FR-019**: Requisições autenticadas sem permissão DEVEM retornar 403.
- **FR-020**: Erros de validação ou estado inválido DEVEM retornar payload consistente para a UI exibir feedback sem quebrar a tela.
- **FR-021**: A recepção DEVE poder desfazer uma chegada registrada, retornando `arrived_at` para `NULL`. O endpoint correspondente (ex: `DELETE /api/operacao/recepcao/chegada` ou `POST /api/operacao/recepcao/chegada/desfazer`) DEVE seguir as mesmas regras de autenticação, autorização e isolamento por salão.
- **FR-022**: As comandas DEVEM ter um status operacional próprio (ex: `em_aberto`, `em_atendimento`, `aguardando_pagamento`, `finalizada`, `cancelada`) que pode ser alterado pela recepção.
- **FR-023**: O sistema DEVE expor endpoint para atualizar o status de uma comanda (ex: `PUT /api/commands/[id]/status`) com validação de permissão e estado.
- **FR-024**: A UI DEVE exibir o status atual de cada comanda na lista de comandas abertas com cor/badge correspondente.
- **FR-025**: A ação de alterar status DEVE ser apresentada inline no card/linha da comanda (dropdown ou botões rápidos).
- **FR-026**: O endpoint `GET /api/operacao/recepcao` DEVE incluir comandas abertas do dia no retorno, unificando-as com os agendamentos na visão operacional.
- **FR-027**: Os contadores resumidos (`summary`) DEVEM somar agendamentos do dia + comandas abertas do dia.
- **FR-028**: Comandas sem agendamento (walk-ins) DEVEM aparecer na lista de recepção como items operacionais, sem informação de horário agendado.
- **FR-029**: O sistema DEVE verificar, antes de abrir nova comanda, se o cliente já possui comanda em aberto no salão no dia corrente.
- **FR-030**: Se o cliente já tiver comanda em aberto, o sistema DEVE exibir mensagem informativa com o número da comanda existente e oferecer opção de visualizá-la, em vez de permitir duplicação.
- **FR-031**: A verificação de comanda duplicada DEVE considerar apenas comandas com status diferente de `finalizada` e `cancelada`.

### Key Entities *(include if feature involves data)*

- **Atendimento/Agendamento**: Representa a visita programada do cliente no dia, com cliente, serviço, profissional, horário e status.
- **Comanda**: Representa o consumo/serviço prestado no salão, vinculada a um cliente, com status operacional, itens e total.
- **Chegada**: Marca operacional de que o cliente chegou ao salão, contendo timestamp e usuário que registrou quando disponível.
- **Cliente**: Pessoa atendida, com nome e telefone para identificação na recepção.
- **Profissional**: Funcionário responsável pelo atendimento.
- **Salão**: Tenant usado para isolar todos os dados da recepção.

## Clarifications

### Session 2026-04-26

- Q: A recepção deve poder desfazer/cancelar uma chegada já registrada? → A: Sim, a recepção pode desfazer/cancelar uma chegada registrada.
- Q: Qual ordenação padrão dos atendimentos na tela de recepção? → A: Ordenação cronológica crescente por start_time (mais cedo primeiro).
- Q: A tela de recepção deve incluir agendamentos com status 'Pendente' além de 'Confirmado'? → A: Sim, incluir tanto Confirmado quanto Pendente.
- Q: A recepção pode registrar chegada para agendamentos com status Pendente? → A: Sim, a recepção pode registrar chegada para agendamentos com status Pendente.
- Q: A tela deve mostrar apenas atendimentos ativos ou todos os do dia? → A: Todos os atendimentos do dia, com visual diferenciado para finalizados/cancelados.

## Responsiveness Checklist (Lumy) *(mandatory for any UI impact)*

Reference: `lumy-design-system/project/RESPONSIVIDADE.md`

- [x] Mobile 320px considered and validated by requirement: cards stacked in 1 column
- [x] Tablet 768px considered and validated by requirement: list or 2-column layout
- [x] Desktop 1024px+ considered and validated by requirement: grid layout
- [x] Navigation/menu remains accessible in all breakpoints
- [x] Touch targets are at least 44x44px where applicable, especially arrival button
- [x] Text legibility in mobile is at least 14px
- [x] Table layouts degrade to cards in mobile when applicable; primary layout should avoid tables on mobile
- [x] Images/perf strategy defined: no mandatory images; avoid unnecessary media and keep payload compact
- [x] No horizontal overflow expected in primary flows
- [x] Input focus behavior/UX defined for mobile and desktop; arrival action is inline button with visible loading/disabled state

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Usuário autorizado consegue carregar a tela de recepção em menos de 2 segundos em conexão móvel comum para um dia com até 50 atendimentos.
- **SC-002**: 100% dos registros de chegada bem-sucedidos atualizam o status do item sem recarregar a página.
- **SC-003**: 100% das chamadas sem autenticação retornam 401 e sem permissão retornam 403.
- **SC-004**: 100% das consultas respeitam isolamento por salão, sem vazamento cross-tenant.
- **SC-005**: Em 320px, 768px e 1024px+, a tela não apresenta overflow horizontal nos fluxos principais.
- **SC-006**: O botão de chegada permanece acionável com touch target mínimo de 44x44px em mobile.
- **SC-007**: 100% das tentativas de abrir comanda para cliente com comanda em aberto são bloqueadas com mensagem informativa.
- **SC-008**: O contador "Total" na tela de recepção soma corretamente agendamentos + comandas abertas do dia.
- **SC-009**: Alteração de status de comanda reflete na UI em menos de 500ms sem recarregar a página.

## Assumptions

- A fonte primária da tela de recepção será a tabela/entidade de agendamentos existente.
- O papel operacional de recepção no sistema atual é `receptionist`; não será criada uma nova role `cashier` ou `reception` nesta feature.
- O dia operacional seguirá o fuso do salão quando disponível; enquanto não houver timezone por salão, usar o padrão de negócio já adotado no projeto.
- Se ainda não existir campo dedicado para chegada (`arrived_at` ou equivalente), a implementação poderá adicionar uma migration mínima para suportar esse estado.
- Toast de confirmação será implementado no frontend usando o padrão de feedback disponível no design system/projeto.
- A feature não inclui check-in por autoatendimento do cliente; apenas ação interna da recepção.
