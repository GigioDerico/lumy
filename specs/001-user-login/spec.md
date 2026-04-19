# Feature Specification: Login de Usuário

**Feature Branch**: `001-user-login`  
**Created**: 2026-04-19  
**Status**: Draft  
**Input**: Usuário acessa o sistema com e-mail e senha, recebe tokens de sessão para navegar nas funcionalidades protegidas.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Autenticação bem-sucedida (Priority: P1)

Um usuário registrado e ativo informa e-mail e senha válidos para acessar a plataforma Lumy e receber uma sessão autenticada.

**Why this priority**: Sem autenticação nenhuma outra funcionalidade do sistema é acessível. É o ponto de entrada de toda a plataforma.

**Independent Test**: Pode ser testado completamente com um usuário ativo no banco — submeter credenciais corretas e verificar se tokens de sessão válidos são retornados.

**Acceptance Scenarios**:

1. **Given** um usuário com conta ativa e credenciais corretas, **When** ele submete e-mail e senha, **Then** o sistema retorna tokens de acesso e refresh junto com os dados básicos do usuário (id, nome, e-mail, papel).
2. **Given** tokens retornados após login bem-sucedido, **When** o usuário usa o access token em uma rota protegida, **Then** o acesso é concedido sem nova autenticação.
3. **Given** um admin autenticado, **When** o login é concluído, **Then** é redirecionado para `/dashboard`.
4. **Given** um profissional autenticado, **When** o login é concluído, **Then** é redirecionado para `/agenda`.
5. **Given** uma recepcionista autenticada, **When** o login é concluído, **Then** é redirecionada para `/recepcao`.

---

### User Story 2 - Rejeição de credenciais inválidas (Priority: P1)

Um usuário tenta acessar o sistema com e-mail ou senha incorretos e recebe feedback claro sem acesso concedido.

**Why this priority**: Segurança fundamental — credenciais erradas jamais devem conceder acesso.

**Independent Test**: Submeter credenciais erradas e verificar que nenhum token é retornado e o erro é informativo mas não revela qual campo está errado.

**Acceptance Scenarios**:

1. **Given** um usuário com senha incorreta, **When** ele submete e-mail válido + senha errada, **Then** o sistema nega o acesso com mensagem de erro clara.
2. **Given** um e-mail não cadastrado, **When** ele é submetido no login, **Then** o sistema nega o acesso de forma consistente com o caso de senha errada.

---

### User Story 3 - Bloqueio de conta inativa (Priority: P2)

Um usuário com conta desativada não consegue acessar o sistema mesmo com credenciais corretas.

**Why this priority**: Necessário para casos de offboarding — ex-colaboradores ou salões suspensos não devem ter acesso.

**Independent Test**: Desativar uma conta e tentar autenticar com credenciais corretas — o sistema deve negar o acesso com código específico de conta inativa.

**Acceptance Scenarios**:

1. **Given** uma conta desativada, **When** o usuário tenta fazer login com credenciais corretas, **Then** o sistema nega o acesso com mensagem indicando conta inativa (não confundível com senha errada).

---

### Edge Cases

- O que acontece quando e-mail ou senha são omitidos na requisição?
- O que acontece com múltiplas tentativas de login com senha errada? (rate limiting)
- O que acontece se o serviço de autenticação ficar indisponível durante o login?
- O que acontece com tokens expirados ao tentar acessar rotas protegidas?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE permitir que usuários se autentiquem fornecendo e-mail e senha válidos.
- **FR-002**: O sistema DEVE validar o formato do e-mail (válido, máx. 255 caracteres) e a presença da senha (mín. 6, máx. 255 caracteres) antes de processar a autenticação.
- **FR-003**: O sistema DEVE retornar tokens de sessão (access token e refresh token) com prazos de expiração distintos após autenticação bem-sucedida.
- **FR-004**: O sistema DEVE retornar os dados básicos do usuário autenticado (identificador, nome, e-mail e papel) junto com os tokens.
- **FR-005**: O sistema DEVE rejeitar tentativas de login de contas desativadas com código de erro distinto do de credenciais inválidas.
- **FR-006**: O sistema DEVE rejeitar credenciais incorretas sem revelar qual campo (e-mail ou senha) está errado.
- **FR-007**: O sistema DEVE rejeitar requisições com campos obrigatórios ausentes com mensagem de validação clara.
- **FR-008**: Todos os tokens de sessão DEVEM ser gerados com segredo armazenado em variável de ambiente — nunca em código-fonte.
- **FR-009**: Após login bem-sucedido, o sistema DEVE redirecionar o usuário com base no seu papel: admin → `/dashboard`, profissional → `/agenda`, recepcionista → `/recepcao`.
- **FR-010**: O sistema DEVE registrar todos os eventos de autenticação (sucesso e falha) com timestamp UTC, endereço IP do cliente e resultado (tipo de erro quando aplicável).

### Key Entities *(include if feature involves data)*

- **Usuário**: Entidade autenticável com e-mail único, credencial de acesso protegida, papel no sistema (admin, profissional, recepcionista) e estado ativo/inativo.
- **Sessão**: Par de tokens (acesso de curta duração + refresh de longa duração) vinculados a um usuário, com prazos de expiração independentes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Usuários com credenciais válidas completam o login em menos de 3 segundos sob condições normais de rede.
- **SC-002**: 100% das tentativas de login com credenciais inválidas são rejeitadas — zero falsos positivos.
- **SC-003**: 100% das tentativas de login de contas inativas são rejeitadas mesmo com credenciais corretas.
- **SC-004**: Access token expira em 24 horas; refresh token expira em 7 dias — nenhum token permanece válido além desses prazos.
- **SC-005**: Campos ausentes (e-mail ou senha) são identificados e comunicados ao usuário sem processar a autenticação.
- **SC-006**: 100% dos eventos de autenticação (sucesso e falha) são registrados com timestamp UTC, IP e resultado — nenhum evento é perdido.

## Clarifications

### Session 2026-04-19

- Q: Após login bem-sucedido, o destino é o mesmo para todos os papéis ou é role-dependent? → A: Redirect por papel — admin → `/dashboard`, profissional → `/agenda`, recepcionista → `/recepcao`
- Q: Múltiplas sessões simultâneas são permitidas? → A: Sim, permitido — múltiplos dispositivos simultâneos sem restrição
- Q: Eventos de login devem ser registrados para auditoria/monitoramento? → A: Registrar todos os eventos (sucesso e falha) com timestamp e IP

## Assumptions

- O sistema de usuários já existe com contas pré-cadastradas; este feature cobre apenas a autenticação, não o cadastro.
- Cada usuário tem exatamente um papel no sistema (admin, profissional ou recepcionista).
- O sistema de autenticação é provido pela infraestrutura do Supabase Auth conforme definido na Constitution do projeto.
- Rate limiting de tentativas de login é responsabilidade da infraestrutura (Supabase/API Gateway), não desta feature.
- A recuperação de senha (esqueci minha senha) está fora do escopo deste feature.
- Sessões simultâneas em múltiplos dispositivos são permitidas; não há mecanismo de revogação de sessão anterior ao fazer novo login.
