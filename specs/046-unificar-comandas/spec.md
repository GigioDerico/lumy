# Feature Specification: Unificação da Tela de Comandas

**Feature Branch**: `046-unificar-comandas`
**Created**: 2026-04-26
**Status**: Draft
**Input**: Unificar atendimento e comanda em uma única tela chamada "Comandas", com KPIs, quadro kanban semanal e criação manual ou via agendamento.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visualizar Visão Geral de Comandas (Priority: P1)

A recepcionista ou gerente acessa o menu "Comandas" e vê imediatamente o estado do dia/semana: quantas comandas estão abertas, em atendimento, fechadas e o faturamento acumulado. Abaixo dos KPIs, um quadro kanban exibe os cards de comanda organizados por status.

**Why this priority**: É a funcionalidade central da tela — sem ela, nenhuma outra ação faz sentido. Substitui e unifica os menus separados de "Atendimento" e "Comanda" que existiam antes.

**Independent Test**: Pode ser testado acessando o menu "Comandas" e verificando que os 4 cards de KPI e o quadro kanban são exibidos com dados reais da semana atual.

**Acceptance Scenarios**:

1. **Given** o usuário está autenticado, **When** acessa o menu "Comandas", **Then** vê a página "Visão Geral" com 4 KPIs (Abertas, Em Atendimento, Fechadas, Faturamento) e o quadro kanban com as 3 colunas.
2. **Given** a tela está carregada, **When** não há comandas na semana, **Then** os KPIs exibem zero e o kanban exibe estado vazio com mensagem orientativa.
3. **Given** existem comandas na semana atual, **When** a tela carrega, **Then** os valores dos KPIs refletem os totais reais e os cards aparecem nas colunas corretas.

---

### User Story 2 - Criar Comanda Manualmente (Priority: P1)

O usuário clica no botão "+ Nova Comanda" disponível na tela de Comandas e abre um fluxo para criar uma comanda manualmente, informando cliente, serviços e profissional.

**Why this priority**: Cria o ponto de entrada principal para comandas walk-in ou criadas fora do fluxo de agendamento.

**Independent Test**: Clicar em "+ Nova Comanda", preencher os campos obrigatórios e confirmar — a comanda deve aparecer na coluna "Abertas" do kanban.

**Acceptance Scenarios**:

1. **Given** o usuário está na tela de Comandas, **When** clica em "+ Nova Comanda", **Then** um formulário/modal é exibido com campos de cliente, serviço(s) e profissional.
2. **Given** o formulário está preenchido com dados válidos, **When** confirma a criação, **Then** a comanda é criada com status "Aberta" e aparece imediatamente no kanban.
3. **Given** o formulário tem campos obrigatórios em branco, **When** tenta confirmar, **Then** mensagens de erro são exibidas e a comanda não é criada.

---

### User Story 3 - Criar Comanda a partir do Agendamento (Priority: P2)

Na tela de Agendamentos, cada agendamento confirmado exibe um botão "Criar Comanda". Ao clicar, a comanda é gerada automaticamente com os dados do agendamento (cliente, serviço, profissional, horário) e fica disponível no kanban de Comandas.

**Why this priority**: Elimina retrabalho para a recepcionista ao transformar agendamentos em atendimentos reais com um clique.

**Independent Test**: Acessar a tela de Agendamentos, localizar um agendamento existente e clicar em "Criar Comanda" — verificar que a comanda aparece no kanban em "Abertas".

**Acceptance Scenarios**:

1. **Given** existe um agendamento na tela de Agendamentos, **When** o usuário clica em "Criar Comanda" no card/linha do agendamento, **Then** uma comanda é criada pré-preenchida com os dados do agendamento.
2. **Given** uma comanda já foi criada para o agendamento, **When** o usuário tenta clicar em "Criar Comanda" novamente, **Then** o botão aparece desabilitado ou exibe mensagem "Comanda já criada" com link para a comanda existente.
3. **Given** a comanda foi criada a partir do agendamento, **When** o usuário acessa o kanban de Comandas, **Then** a comanda aparece na coluna "Abertas" com o número CMD gerado.

---

### User Story 4 - Navegar pelo Kanban com Filtro de Data (Priority: P2)

Por padrão, o kanban exibe as comandas da semana atual. O usuário pode alterar o período de visualização para ver outras semanas ou datas específicas, sem perder a referência do período atual.

**Why this priority**: Permite consulta histórica e acompanhamento de períodos anteriores sem trocar de tela.

**Independent Test**: Carregar o kanban (mostra semana atual) e usar o seletor de data para mudar para a semana anterior — os cards devem refletir o período selecionado.

**Acceptance Scenarios**:

1. **Given** o kanban está carregado, **When** nenhum filtro de data foi alterado, **Then** são exibidas somente as comandas da semana atual (segunda a domingo).
2. **Given** o usuário clica no seletor de data, **When** seleciona um período diferente, **Then** o kanban recarrega exibindo apenas as comandas do período selecionado.
3. **Given** um período foi selecionado, **When** o usuário clica em "Hoje" ou "Esta semana", **Then** o kanban volta a exibir o período atual.

---

### User Story 5 - Visualizar e Interagir com Card de Comanda (Priority: P3)

Cada card no kanban exibe as informações essenciais da comanda: número (CMD-XXXX), nome do cliente, horário agendado, serviços, profissional responsável e total estimado. O usuário pode mover ou abrir a comanda para ver detalhes completos.

**Why this priority**: Enriquece a operação diária, mas o kanban já entrega valor sem essa interação profunda.

**Independent Test**: Verificar que os cards exibem todos os campos esperados e que clicar em um card abre os detalhes.

**Acceptance Scenarios**:

1. **Given** existem comandas no kanban, **When** o usuário visualiza um card, **Then** vê: número CMD, nome do cliente, horário, serviços, profissional e valor total estimado.
2. **Given** o usuário clica em um card, **When** o detalhe abre, **Then** exibe todas as informações da comanda com botões de ação para avançar ou regredir status (Aberta → Em Atendimento → Fechada).
3. **Given** o usuário arrasta um card para outra coluna no kanban, **When** solta o card, **Then** o status da comanda é atualizado imediatamente para o status da coluna de destino.

---

### Edge Cases

- O que acontece quando a semana atual não tem nenhuma comanda? → Colunas do kanban exibem estado vazio.
- O que acontece se o faturamento ainda não tem valor? → KPI de Faturamento exibe R$ 0,00.
- O que acontece quando o usuário tenta criar uma comanda sem clientes cadastrados? → Sistema orienta o usuário a cadastrar um cliente primeiro.
- O que acontece quando o agendamento origem é cancelado após a comanda ser criada? → A comanda permanece existente; o cancelamento do agendamento não destrói a comanda automaticamente.
- Como o sistema se comporta em telas pequenas (mobile)? → Colunas do kanban empilham verticalmente; cards mantêm todas as informações visíveis.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE substituir os menus separados "Atendimento" e "Recepção/Comanda" por um único menu chamado "Comandas" na navegação principal.
- **FR-002**: A tela de Comandas DEVE exibir 4 cards de KPI: "Comandas Abertas", "Em Atendimento", "Fechadas" e "Faturamento".
- **FR-003**: O KPI "Faturamento" DEVE exibir o total faturado no período selecionado, com indicador de variação em relação ao período anterior.
- **FR-004**: O quadro kanban DEVE ter 3 colunas fixas: "Abertas", "Em Atendimento" e "Fechadas".
- **FR-004a**: O usuário DEVE poder avançar o status de uma comanda de duas formas: (1) arrastando o card entre colunas do kanban (drag-and-drop), ou (2) clicando em botão de ação dentro do detalhe da comanda.
- **FR-004b**: Ao arrastar um card para uma coluna diferente, o status da comanda DEVE ser persistido imediatamente. Em caso de falha, o card DEVE retornar à coluna original com mensagem de erro.
- **FR-005**: O kanban DEVE exibir por padrão as comandas da semana atual (segunda a domingo).
- **FR-006**: O kanban DEVE oferecer um seletor de período que permita alterar a janela de visualização das comandas.
- **FR-007**: Cada card no kanban DEVE exibir: número da comanda (CMD-XXXX), nome do cliente, horário agendado/chegada, serviços, profissional responsável e total estimado.
- **FR-008**: A tela de Comandas DEVE ter um botão "+ Nova Comanda" que permita criar uma comanda manualmente.
- **FR-009**: A tela de Agendamentos DEVE exibir um botão "Criar Comanda" em agendamentos que: (1) ainda não possuem comanda vinculada, e (2) têm status ativo (qualquer status exceto "Cancelado" e "Concluído").
- **FR-010**: O botão "Criar Comanda" na tela de Agendamentos DEVE estar desabilitado (ou indicar "Comanda já criada") para agendamentos que já possuem comanda vinculada.
- **FR-011**: Ao criar uma comanda a partir do agendamento, o sistema DEVE pré-preencher automaticamente cliente, serviço(s), profissional e horário.
- **FR-012**: O sistema DEVE gerar um número único sequencial para cada comanda (formato CMD-XXXX).
- **FR-013**: O sistema DEVE permitir busca de comandas por nome de cliente, número de comanda ou profissional.
- **FR-014**: O kanban DEVE filtrar automaticamente por role: gerente e recepcionista visualizam comandas de todos os profissionais; profissionais visualizam apenas suas próprias comandas.
- **FR-015**: Gerentes e recepcionistas DEVEM ter acesso a um filtro adicional "Todos os profissionais / Por profissional" para refinar a visualização do kanban.
- **FR-016**: Comandas com status "Aberta" ou "Em Atendimento" DEVEM permitir edição de cliente, serviços e profissional responsável.
- **FR-017**: Comandas com status "Fechada" DEVEM ser somente leitura — nenhum campo pode ser alterado após o fechamento.

### Key Entities

- **Comanda**: Registro de atendimento unificado. Atributos principais: número único (CMD-XXXX), cliente, lista de serviços, profissional(is), status (Aberta / Em Atendimento / Fechada), valor total estimado, valor final, data/hora de criação, data/hora de conclusão, origem (manual ou agendamento vinculado).
- **Agendamento**: Entidade existente. Passa a ter referência opcional para uma Comanda vinculada.
- **KPI de Comandas**: Agregação calculada em tempo real: contagem por status e soma de faturamento para o período selecionado.

## Responsiveness Checklist (Lumy) *(mandatory for any UI impact)*

Reference: `lumy-design-system/project/RESPONSIVIDADE.md`

- [ ] Mobile 320px considerado: kanban empilha colunas verticalmente; cards ocupam largura total
- [ ] Tablet 768px considerado: kanban exibe 2 colunas visíveis com scroll horizontal para a terceira
- [ ] Desktop 1024px+ considerado: kanban exibe as 3 colunas lado a lado (design de referência)
- [ ] Navegação/menu permanece acessível em todos os breakpoints
- [ ] Touch targets de pelo menos 44x44px nos botões e cards interativos
- [ ] Texto legível em mobile com no mínimo 14px
- [ ] Cards do kanban são o formato nativo — não há tabela para converter
- [ ] Imagens/ícones otimizados (ícones SVG inline, sem assets pesados)
- [ ] Sem overflow horizontal esperado nos fluxos primários
- [ ] Comportamento de foco em inputs (busca, seletor de data) definido para mobile e desktop

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A recepcionista consegue criar uma comanda (manual ou via agendamento) em menos de 60 segundos.
- **SC-002**: O kanban exibe os dados da semana atual sem necessidade de filtros adicionais — zero cliques extras para ver "hoje".
- **SC-003**: 100% dos agendamentos confirmados exibem o botão "Criar Comanda", eliminando a necessidade de navegar entre telas separadas.
- **SC-004**: Os KPIs são atualizados em tempo real (ou com defasagem máxima de 30 segundos) refletindo mudanças de status das comandas.
- **SC-005**: A tela unificada reduz o número de cliques para registrar a chegada de um cliente de 4+ cliques para no máximo 2 cliques.
- **SC-006**: A tela é funcional e utilizável em dispositivos móveis (320px) sem perda de informação crítica nos cards.

## Clarifications

### Session 2026-04-26

- Q: Como o usuário avança o status de uma comanda? → A: Ambos — drag-and-drop entre colunas do kanban E botão de ação dentro do detalhe da comanda.
- Q: O kanban exibe comandas de quais profissionais por padrão? → A: Depende do role — gerente/recepcionista vê todos os profissionais; profissional vê apenas as suas próprias comandas.
- Q: Após criada, a comanda pode ter seus dados editados? → A: Sim — cliente, serviços e profissional são editáveis enquanto o status for "Aberta" ou "Em Atendimento". Comandas "Fechadas" são somente leitura.
- Q: Quais status de agendamento permitem clicar em "Criar Comanda"? → A: Qualquer status ativo, exceto "Cancelado" e "Concluído".

## Assumptions

- O design de referência seguirá fielmente a imagem `lumy-design-system/project/pages/comandas.png`, que mostra: 4 KPIs no topo, quadro kanban com 3 colunas, cards com número CMD, cliente, horário, serviços, profissional e total estimado.
- Os tokens visuais Plum/Rose/Cream/Inter do Lumy Design System serão aplicados em todos os componentes novos.
- O menu lateral existente já possui entrada para "Comandas" conforme a imagem de referência — a tarefa inclui remover entradas legadas ("Atendimento", "Recepção") e garantir que "Comandas" seja o único ponto de entrada.
- A estrutura de dados de Comanda já existe parcialmente no banco de dados (branch `044-operacao-recepcao`); esta feature refatora a UI sem recriar a modelagem do zero.
- O seletor de período do kanban oferecerá as opções: "Hoje", "Esta semana" (padrão), "Semana anterior" e seleção de intervalo customizado.
- O KPI "Faturamento" mostra o valor das comandas com status "Fechada" no período selecionado.
- A criação de comanda a partir do agendamento não cancela nem altera o agendamento original — ambos coexistem.
- Permissões de acesso ao menu "Comandas" seguirão as regras de roles já definidas no sistema.
