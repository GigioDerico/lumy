# Feature Specification: Padrão de Popup de Detalhes e Edição nas Listas

**Feature Branch**: `031-appointment-popup-edit`  
**Created**: 2026-04-23  
**Status**: Draft  
**Input**: User description: "quando clica na linha da lista do agendamento, abre o popup com todos os detalhes do agendamento, dentro do popup deve ter um botão para editar os dados desse agendamento, dentro desse mesmo popup libera os campos para editar os dados do agendamento, o user pode clicar em salvar e gravar os dados alterados ou cancelar e não salvar as alterações" + ajuste de escopo para todas as listas (clientes, funcionários, serviços etc)

## Clarifications

### Session 2026-04-23

- Q: Quais listas devem receber esse padrão já nesta feature 031? → A: Apenas listas que já possuem edição hoje (`clientes`, `funcionarios`, `services`, `agendamentos`).
- Q: No popup, quais campos devem ficar editáveis? → A: Apenas os mesmos campos que já são editáveis hoje em cada módulo.
- Q: Como tratar fechamento do popup com alterações não salvas? → A: Exibir confirmação de descarte antes de fechar.
- Q: Como apresentar “Editar” para usuário sem permissão? → A: Exibir ação desabilitada com mensagem de permissão.
- Q: Como atualizar a lista após salvar edição no popup? → A: Fechar popup e recarregar os dados da lista (refetch).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Abrir Detalhes da Linha em Todas as Listas (Priority: P1)

Como usuário do sistema, quero clicar em uma linha de qualquer lista de gestão para abrir um popup com os detalhes completos daquele item, para consultar informações sem sair da tela atual.

**Why this priority**: O acesso rápido a detalhes em contexto é base para padronização da experiência e reduz tempo operacional em todos os módulos.

**Independent Test**: Em cada lista alvo (`clientes`, `funcionarios`, `services`, `agendamentos`), clicar em uma linha deve abrir um popup com detalhes do item selecionado.

**Acceptance Scenarios**:

1. **Given** que uma lista de gestão contém itens, **When** o usuário clica em uma linha, **Then** o sistema abre um popup com os detalhes daquele item.
2. **Given** que o popup está aberto, **When** o usuário fecha o popup, **Then** a lista permanece no mesmo estado (filtros/página) sem alterar dados.
3. **Given** que existem várias linhas, **When** o usuário clica em linhas diferentes em momentos distintos, **Then** o popup sempre mostra os dados do item selecionado mais recentemente.

---

### User Story 2 - Editar Item no Mesmo Popup (Priority: P1)

Como usuário do sistema, quero editar os dados do item no próprio popup (sem trocar de tela), para salvar alterações com agilidade ou cancelar sem gravar.

**Why this priority**: A edição contextual é o principal ganho funcional da mudança e deve funcionar de forma consistente em todos os módulos.

**Independent Test**: Em cada lista alvo, com popup aberto, clicar em "Editar" habilita os campos editáveis; clicar em "Salvar" persiste as alterações; clicar em "Cancelar" descarta o rascunho.

**Acceptance Scenarios**:

1. **Given** um popup de item aberto em modo leitura, **When** o usuário clica em "Editar", **Then** somente os campos já permitidos no módulo atual ficam habilitados no mesmo popup.
2. **Given** campos editáveis alterados, **When** o usuário clica em "Salvar", **Then** o sistema persiste os novos dados, fecha o popup e recarrega os dados da lista para refletir o conteúdo atualizado.
3. **Given** campos editáveis alterados, **When** o usuário clica em "Cancelar", **Then** nenhuma alteração é gravada e o item permanece com os valores originais.
4. **Given** tentativa de salvar com dados inválidos ou não permitidos, **When** o usuário confirma o salvamento, **Then** o sistema bloqueia a gravação e informa o erro sem perder o contexto do popup.

---

### User Story 3 - Padronização de Experiência Entre Módulos (Priority: P2)

Como usuário recorrente, quero o mesmo padrão de interação entre listas diferentes, para não precisar reaprender ações ao alternar entre clientes, funcionários, serviços e agendamentos.

**Why this priority**: Consistência reduz erro operacional e melhora velocidade de uso em rotinas multi-módulo.

**Independent Test**: Alternar entre listas alvo e validar que abrir popup, entrar em edição, salvar e cancelar seguem o mesmo fluxo e nomenclatura.

**Acceptance Scenarios**:

1. **Given** listas de módulos diferentes, **When** o usuário interage com as linhas, **Then** o padrão visual e de ação do popup é consistente.
2. **Given** o usuário conclui edição em um módulo, **When** abre outro módulo, **Then** encontra o mesmo fluxo de detalhes/edição/cancelamento.

### Edge Cases

- Usuário altera campos e fecha o popup sem salvar: o sistema não deve persistir alterações parciais.
- Usuário tenta fechar popup com alterações pendentes (X, ESC ou clique fora): o sistema deve solicitar confirmação para descartar antes de fechar.
- Usuário tenta salvar sem alterar nenhum campo: o sistema deve tratar sem erro e manter dados consistentes.
- Item é modificado ou removido por outra sessão enquanto o popup está aberto: ao salvar, o sistema deve informar que os dados não estão mais disponíveis/atuais.
- Usuário sem permissão de edição abre o popup: deve conseguir visualizar detalhes, mas não concluir alterações.
- Usuário sem permissão tenta editar: botão/ação de edição deve aparecer desabilitado com indicação clara de falta de permissão.
- Erro de rede durante salvar: o popup deve permanecer aberto com mensagem de erro e opção de tentar novamente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST aplicar o padrão de clique na linha para abrir popup de detalhes nas listas de `clientes`, `funcionarios`, `services` e `agendamentos`.
- **FR-002**: O popup MUST exibir todos os dados relevantes do item selecionado para consulta operacional.
- **FR-003**: O popup MUST conter um botão de ação para iniciar edição dos dados do item.
- **FR-004**: Ao iniciar edição, o sistema MUST habilitar no mesmo popup somente os campos já permitidos para alteração no módulo correspondente.
- **FR-005**: O sistema MUST permitir ao usuário salvar as alterações feitas no popup.
- **FR-006**: O sistema MUST persistir apenas alterações válidas e autorizadas.
- **FR-007**: O sistema MUST oferecer ação de cancelar edição, descartando todas as alterações não salvas.
- **FR-007A**: Ao tentar fechar o popup com alterações pendentes, o sistema MUST exibir confirmação de descarte antes de encerrar.
- **FR-008**: Após salvar com sucesso, o sistema MUST fechar o popup e recarregar (refetch) os dados da lista correspondente.
- **FR-009**: Em falha de validação, permissão ou atualização, o sistema MUST exibir mensagem de erro clara sem perder o contexto da edição.
- **FR-010**: O fluxo MUST respeitar as regras de permissão e validação já existentes de cada módulo para atualização de dados.
- **FR-010A**: Para usuários sem permissão de edição, a ação "Editar" MUST ser exibida desabilitada com mensagem explicativa de permissão insuficiente.
- **FR-011**: O padrão MUST ser consistente entre as listas de `clientes`, `funcionarios`, `services` e `agendamentos`.
- **FR-012**: Nesta entrega, o padrão MUST NOT ser aplicado a listas secundárias que não possuem fluxo de edição já existente.

### Key Entities *(include if feature involves data)*

- **Item de Lista de Gestão**: entidade exibida em listas operacionais (ex.: cliente, funcionário, serviço, agendamento) com dados resumidos e detalhados.
- **Estado do Popup de Detalhes/Edição**: estado de interface que alterna entre visualização e edição, mantendo valores originais e alterados até salvar ou cancelar.
- **Rascunho de Edição**: conjunto temporário de alterações no popup que só se torna persistente após confirmação explícita de salvamento.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% dos cliques em linhas válidas das listas alvo abrem o popup do item correspondente.
- **SC-002**: 100% das ações de "Cancelar" mantêm os dados originais sem gravação de alterações.
- **SC-003**: Pelo menos 95% das edições salvas com dados válidos fecham o popup e refletem na lista correspondente sem necessidade de recarregar manualmente a página.
- **SC-004**: 100% das tentativas de salvar com erro retornam feedback visível ao usuário no próprio fluxo do popup.

## Assumptions

- O usuário já está autenticado e possui acesso às listas de gestão do dashboard.
- As regras de quais campos podem ser editados seguem o comportamento já existente em cada módulo.
- O popup reutiliza os dados já disponíveis da lista e, quando necessário, consulta/valida informações atuais antes de persistir.
- A funcionalidade é aplicada, nesta entrega, apenas às listas que já possuem edição no produto (`clientes`, `funcionarios`, `services`, `agendamentos`) sem criação de novas telas dedicadas.
- O conjunto de campos editáveis em cada popup seguirá exatamente as capacidades de edição já existentes no módulo atual.
