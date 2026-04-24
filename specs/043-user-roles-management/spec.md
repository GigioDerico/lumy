# Feature Specification: Gestão de Roles de Usuários

**Feature Branch**: `043-user-roles-management`  
**Created**: 2026-04-24  
**Status**: Draft  
**Input**: User description: "precisamos implementar mais profundamente a role do usuário, para criar contas no inicio o user sera sempre admin, mas dentro do painel precisa ter a opção de criar usuário com outra função"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Registro como Admin (Priority: P1)

Quando um novo studio se cadastra no Lumy, o primeiro usuário criado recebe automaticamente a role `admin`, sem necessidade de seleção. Isso garante que o proprietário do studio tenha controle total desde o início.

**Why this priority**: É o ponto de entrada de qualquer novo studio na plataforma. Sem isso, o studio não teria um responsável com acesso completo.

**Independent Test**: Pode ser testado criando uma nova conta — após o registro, verificar que o usuário possui role `admin` e acesso a todas as funcionalidades do painel.

**Acceptance Scenarios**:

1. **Given** a tela de cadastro, **When** um novo usuário preenche email e senha e confirma, **Then** a conta é criada com role `admin` automaticamente.
2. **Given** um usuário recém-registrado, **When** acessa o painel, **Then** tem acesso a todas as funcionalidades, incluindo gestão de usuários.

---

### User Story 2 - Criar Usuário com Role Específica (Priority: P1)

O admin do studio pode criar novos usuários (funcionários, recepcionistas) diretamente pelo painel, atribuindo a role adequada no momento da criação.

**Why this priority**: Permite que o studio onboard sua equipe sem que cada membro precise se auto-registrar, mantendo o admin no controle das permissões.

**Independent Test**: Com um usuário admin logado, acessar a gestão de usuários, criar um novo usuário com role `professional` e verificar que o usuário criado possui acesso apenas às funções permitidas para essa role.

**Acceptance Scenarios**:

1. **Given** um admin autenticado no painel, **When** acessa a seção de usuários e preenche nome, email e role, **Then** o novo usuário é criado e recebe um email de convite para definir sua senha.
2. **Given** um admin criando um novo usuário, **When** seleciona a role `receptionist`, **Then** o usuário criado tem acesso apenas às funcionalidades de recepção.
3. **Given** um admin criando um novo usuário, **When** seleciona a role `professional`, **Then** o usuário criado visualiza apenas sua agenda e comissões.
4. **Given** um usuário não-admin, **When** tenta acessar a gestão de usuários, **Then** o acesso é negado com mensagem de permissão insuficiente.

---

### User Story 3 - Gerenciar Usuários Existentes (Priority: P2)

O admin pode visualizar a lista de usuários do studio, editar roles, desativar ou reativar contas.

**Why this priority**: Mantém a segurança do sistema ao permitir que o admin revogue acessos ou ajuste permissões quando a equipe muda.

**Independent Test**: Listar usuários existentes, alterar a role de um usuário de `professional` para `receptionist` e verificar que o usuário passa a ter o conjunto correto de permissões.

**Acceptance Scenarios**:

1. **Given** um admin no painel de usuários, **When** visualiza a lista, **Then** vê todos os usuários do studio com nome, email, role e status (ativo/inativo).
2. **Given** um admin editando um usuário, **When** altera a role, **Then** as permissões do usuário entram em vigor na próxima sessão do usuário afetado.
3. **Given** um admin desativando um usuário, **When** confirma a ação, **Then** a sessão ativa do usuário é encerrada imediatamente e ele não consegue mais fazer login.
4. **Given** um admin reativando um usuário, **When** confirma a ação, **Then** o usuário pode fazer login novamente com a mesma role que tinha.

---

### User Story 4 - Controle de Acesso por Role (Priority: P1)

O sistema aplica restrições de acesso automaticamente baseadas na role do usuário logado, sem necessidade de configuração adicional.

**Why this priority**: Garante a segurança dos dados do studio — um funcionário não deve ver informações financeiras ou de outros clientes além dos seus.

**Independent Test**: Logar com cada tipo de role e verificar que as seções inacessíveis não aparecem no menu e retornam erro ao acesso direto via URL.

**Acceptance Scenarios**:

1. **Given** um usuário com role `professional` logado, **When** tenta acessar financeiro ou relatórios gerais, **Then** a rota retorna acesso negado.
2. **Given** um usuário com role `receptionist` logado, **When** acessa o painel, **Then** vê apenas agenda e gestão de clientes, sem módulos financeiros.
3. **Given** um usuário com role `admin` logado, **When** acessa qualquer seção, **Then** tem acesso completo a todos os módulos.

---

### Edge Cases

- O que acontece se o único admin do studio tentar ser rebaixado para outra role? O sistema deve impedir a remoção do último admin.
- O que acontece se um usuário recém-convidado não aceitar o convite dentro de 24 horas? O convite expira e pode ser reenviado pelo admin.
- O que acontece se um admin tenta criar um usuário com email já cadastrado em outro studio? O sistema deve verificar se o email já está em uso no mesmo studio.
- O que acontece se um usuário está logado e sua role é alterada? As novas permissões entram em vigor na próxima sessão.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE atribuir automaticamente a role `admin` ao primeiro usuário registrado de cada studio, sem exigir seleção de role no cadastro.
- **FR-002**: Usuários com role `admin` DEVEM poder criar novos usuários para o studio, especificando nome, email e role — incluindo a role `admin`.
- **FR-003**: O sistema DEVE enviar um email de convite ao novo usuário criado pelo admin, contendo link para definir sua senha.
- **FR-004**: Usuários com role `admin` DEVEM poder visualizar a lista completa de usuários do studio com nome, email, role e status.
- **FR-005**: Usuários com role `admin` DEVEM poder alterar a role de qualquer usuário do studio, exceto quando isso resultaria em zero admins.
- **FR-006**: Usuários com role `admin` DEVEM poder desativar e reativar contas de outros usuários do studio. A desativação DEVE invalidar imediatamente qualquer sessão ativa do usuário afetado.
- **FR-007**: O sistema DEVE impedir a desativação ou rebaixamento de role do último usuário admin do studio.
- **FR-008**: O sistema DEVE aplicar restrições de acesso baseadas em role em todas as rotas e funcionalidades do painel.
- **FR-009**: Usuários sem role `admin` NÃO DEVEM ter acesso à gestão de usuários.
- **FR-010**: Usuários com role `professional` DEVEM ter acesso apenas à sua própria agenda, clientes vinculados a eles e suas comissões.
- **FR-011**: Usuários com role `receptionist` DEVEM ter acesso à agenda geral, gestão de clientes e comandas, sem acesso a módulos financeiros ou comissões de outros.

### Key Entities

- **User**: Representa um membro da equipe do studio. Atributos: id, email, nome, role, status (ativo/inativo), studio_id, criado_em, convidado_em.
- **Role**: Enum com valores `admin`, `professional`, `receptionist`. Define o conjunto de permissões do usuário.
- **Invite**: Representa um convite pendente para um novo usuário. Atributos: token, email, role, expira_em (24 horas após envio), aceito_em.
- **Studio**: O contexto organizacional ao qual todos os usuários pertencem. Cada usuário pertence a exatamente um studio.

## Responsiveness Checklist (Lumy) *(mandatory for any UI impact)*

Reference: `lumy-design-system/project/RESPONSIVIDADE.md`

- [x] Mobile 320px considerado e validado
- [x] Tablet 768px considerado e validado
- [x] Desktop 1024px+ considerado e validado
- [x] Navegação/menu permanece acessível em todos os breakpoints
- [x] Touch targets de pelo menos 44x44px onde aplicável
- [x] Legibilidade de texto no mobile é de pelo menos 14px
- [x] Layouts de tabela degradam para cards no mobile
- [ ] Estratégia de imagens/performance definida (N/A para esta feature)
- [x] Sem overflow horizontal esperado nos fluxos primários
- [x] Comportamento de foco em inputs definido para mobile e desktop

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O admin consegue criar um novo usuário em menos de 2 minutos a partir do painel.
- **SC-002**: Após o registro, 100% dos novos usuários recebem automaticamente a role `admin` sem intervenção manual.
- **SC-003**: 100% das rotas protegidas retornam acesso negado para roles sem permissão, sem exceções.
- **SC-004**: O sistema nunca permite que um studio fique sem nenhum usuário `admin`.
- **SC-005**: O email de convite é entregue em até 2 minutos após a criação do usuário pelo admin.

## Clarifications

### Session 2026-04-24

- Q: O admin pode criar outros usuários com role `admin`? → A: Sim — múltiplos admins são permitidos por studio.
- Q: Qual é o prazo de expiração do convite enviado por email? → A: 24 horas após o envio.
- Q: Ao desativar ou alterar role, o sistema força logout do usuário afetado? → A: Desativação revoga sessão imediatamente; mudança de role entra em vigor apenas na próxima sessão.

## Assumptions

- O sistema de autenticação existente (Supabase Auth) será reaproveitado; o convite será implementado via funcionalidade nativa de convite do Supabase ou mecanismo equivalente.
- Cada usuário pertence a exatamente um studio — não há suporte a multi-studio nesta feature.
- As roles disponíveis são fixas: `admin`, `professional`, `receptionist` — não há roles customizáveis nesta versão.
- A alteração de role entra em vigor na próxima sessão do usuário (não em tempo real). A desativação de conta, por ser uma ação de segurança, invalida a sessão ativa imediatamente.
- O admin pode criar outros usuários com role `admin` — existe apenas uma role `admin` padrão sem hierarquias internas, e múltiplos admins são permitidos por studio.
- O sistema de email já está configurado no ambiente; esta feature apenas aciona o envio.
