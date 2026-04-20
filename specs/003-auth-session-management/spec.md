# Feature Specification: Gerenciamento de Sessão Auth

**Feature Branch**: `003-auth-session-management`  
**Created**: 2026-04-19  
**Status**: Draft  
**Input**: Completar o módulo de autenticação com: proteção de rotas autenticadas (middleware de sessão), fluxo de recuperação de senha em dois passos e logout seguro.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Proteção de rotas autenticadas (Priority: P1)

Um usuário não autenticado que tenta acessar uma rota protegida é redirecionado automaticamente para a página de login, sem acessar nenhum conteúdo privado.

**Why this priority**: Sem proteção de rotas, qualquer pessoa acessa o dashboard — todas as features protegidas ficam expostas.

**Independent Test**: Acessar `/dashboard` sem estar logado → verificar redirecionamento para `/login`. Acessar `/dashboard` com sessão válida → verificar que o conteúdo é exibido normalmente.

**Acceptance Scenarios**:

1. **Given** um visitante sem sessão ativa, **When** ele tenta acessar qualquer rota protegida (`/dashboard`, `/agenda`, `/recepcao`), **Then** é redirecionado para `/login` com a URL original preservada como parâmetro de retorno (`?redirectTo=<url>`).
5. **Given** um usuário que fez login a partir de um redirect com `?redirectTo`, **When** o login é bem-sucedido, **Then** é redirecionado para a URL em `redirectTo`; na ausência do parâmetro, o redirect por papel é o fallback.
2. **Given** um usuário com sessão válida, **When** ele navega pelas rotas protegidas, **Then** o acesso é concedido sem redirecionamentos.
3. **Given** um usuário com sessão expirada, **When** ele tenta acessar uma rota protegida, **Then** é redirecionado para `/login` e a sessão expirada é limpa.
4. **Given** um usuário autenticado, **When** ele acessa `/login` ou `/register`, **Then** é redirecionado para sua rota de destino por papel (admin → `/dashboard`, etc.).

---

### User Story 2 - Recuperação de senha (Priority: P2)

Um usuário que esqueceu sua senha solicita um link de recuperação por e-mail e, ao clicar no link, define uma nova senha sem precisar saber a senha antiga.

**Why this priority**: Essencial para retenção — usuários que não conseguem recuperar o acesso abandonam a plataforma.

**Independent Test**: Submeter e-mail cadastrado no fluxo "esqueci minha senha" → verificar que o e-mail de recuperação é enviado (ou simulado em dev). Usar o link do e-mail → verificar que a nova senha é aceita no login subsequente.

**Acceptance Scenarios**:

1. **Given** um usuário com e-mail cadastrado, **When** ele solicita recuperação de senha, **Then** recebe um e-mail com link de redefinição válido por 1 hora.
2. **Given** um e-mail não cadastrado, **When** solicitado para recuperação, **Then** o sistema responde da mesma forma que para e-mail válido (sem revelar se o e-mail existe).
3. **Given** um link de recuperação válido, **When** o usuário define uma nova senha que atende aos requisitos, **Then** a senha é atualizada e ele pode fazer login imediatamente.
4. **Given** um link de recuperação expirado (>1h), **When** o usuário tenta usá-lo, **Then** recebe mensagem clara de link expirado com opção de solicitar novo link.
5. **Given** uma nova senha que não atende aos requisitos, **When** submetida no formulário de redefinição, **Then** o sistema rejeita com feedback descritivo dos requisitos não atendidos.

---

### User Story 3 - Logout (Priority: P2)

Um usuário autenticado encerra sua sessão de forma segura, garantindo que nenhum acesso subsequente seja possível com a mesma sessão.

**Why this priority**: Necessário para segurança básica — especialmente em dispositivos compartilhados (salões têm computadores de recepção).

**Independent Test**: Fazer logout → verificar redirecionamento para `/login`. Tentar acessar `/dashboard` após logout → verificar que é redirecionado para `/login` (sessão inválida).

**Acceptance Scenarios**:

1. **Given** um usuário autenticado, **When** ele clica em "Sair", **Then** sua sessão é encerrada e ele é redirecionado para `/login`.
2. **Given** uma sessão encerrada por logout, **When** o usuário tenta acessar uma rota protegida, **Then** é redirecionado para `/login` (sessão não reutilizável).
3. **Given** múltiplas abas abertas, **When** o usuário faz logout em uma aba, **Then** as demais abas também perdem acesso na próxima navegação.

---

### Edge Cases

- O que acontece se o serviço de e-mail estiver indisponível durante a solicitação de recuperação?
- O que acontece se o usuário solicitar múltiplos links de recuperação em sequência?
- Se a conta for desativada enquanto um link de recuperação ainda é válido, o reset é bloqueado ao tentar usar o link — a conta inativa não pode redefinir senha; usuário recebe mensagem de conta inativa.
- O que acontece com sessões de outros dispositivos quando o usuário redefine a senha?

## Requirements *(mandatory)*

### Functional Requirements

**Proteção de Rotas (US1)**

- **FR-001**: O sistema DEVE bloquear acesso a rotas protegidas para usuários sem sessão ativa, redirecionando para `/login`.
- **FR-002**: O sistema DEVE preservar a URL de destino original como parâmetro de retorno no redirecionamento para login.
- **FR-003**: O sistema DEVE redirecionar usuários já autenticados que acessam `/login` ou `/register` para a rota correta por papel.
- **FR-003a**: Após login bem-sucedido, o sistema DEVE redirecionar para a URL em `?redirectTo` quando presente; na ausência do parâmetro, o redirect por papel é o fallback. A ação de sign-in (feature 001) DEVE ser atualizada para ler este parâmetro.
- **FR-004**: O sistema DEVE renovar automaticamente sessões válidas sem interromper a navegação do usuário.

**Recuperação de Senha (US2)**

- **FR-005**: O sistema DEVE aceitar um e-mail e enviar um link de recuperação de senha com validade de 1 hora.
- **FR-006**: O sistema DEVE responder de forma idêntica para e-mails cadastrados e não cadastrados na solicitação de recuperação (prevenção de enumeração).
- **FR-007**: O sistema DEVE validar a força da nova senha nos mesmos requisitos do cadastro (8+ chars, maiúscula, minúscula, número, especial).
- **FR-008**: O sistema DEVE invalidar o link de recuperação após o uso — cada link funciona uma única vez.
- **FR-008a**: O sistema DEVE bloquear a redefinição de senha para contas inativas (`is_active = false`) mesmo que o link seja válido, exibindo mensagem de conta inativa.
- **FR-009**: O sistema DEVE exibir mensagem clara quando um link de recuperação estiver expirado, com opção de solicitar novo link.

**Logout (US3)**

- **FR-010**: O sistema DEVE encerrar a sessão ativa do usuário ao fazer logout.
- **FR-011**: O sistema DEVE redirecionar o usuário para `/login` após logout bem-sucedido.
- **FR-012**: Após logout, qualquer tentativa de acessar rotas protegidas com a sessão anterior DEVE ser bloqueada.

### Key Entities *(include if feature involves data)*

- **Sessão**: Estado de autenticação do usuário gerenciado pelo provedor de auth, com renovação automática e expiração configurável.
- **Link de Recuperação**: Token único de uso único vinculado a um usuário, com validade de 1 hora, enviado por e-mail e invalidado após uso ou expiração.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das tentativas de acesso a rotas protegidas sem sessão válida são bloqueadas e redirecionadas.
- **SC-002**: O e-mail de recuperação de senha chega ao destinatário em menos de 2 minutos após a solicitação.
- **SC-003**: Links de recuperação expiram em exatamente 1 hora — links com mais de 1h não redefinam senha.
- **SC-004**: 100% dos links de recuperação são invalidados após uso — o mesmo link não pode ser usado duas vezes.
- **SC-005**: Após logout, 100% das tentativas de reutilizar a sessão são bloqueadas.
- **SC-006**: Usuários autenticados acessando `/login` ou `/register` são redirecionados em menos de 1 segundo.

## Clarifications

### Session 2026-04-19

- Q: Após login com `?redirectTo`, o sistema honra o destino original ou redireciona por papel? → A: Honrar `redirectTo` quando presente; redirect por papel como fallback
- Q: Conta desativada com link de recuperação válido — o reset funciona? → A: Bloquear — conta inativa não redefine senha; exibir mensagem de conta inativa

## Assumptions

- A proteção de rotas é implementada via middleware do framework (executado em toda requisição antes do conteúdo da página).
- O envio de e-mails de recuperação é gerenciado pelo provedor de autenticação (Supabase Auth) — nenhuma integração de e-mail third-party é implementada nesta feature.
- Sessões de outros dispositivos NÃO são invalidadas quando o usuário redefine a senha (comportamento padrão; revogação global fica fora de escopo).
- Links de recuperação solicitados em sequência invalidam o anterior — apenas o link mais recente é válido.
- O formulário de redefinição de senha utiliza os componentes do design system Lumy (shadcn/ui preset Nova, tokens Plum/Rose/Cream, Inter font).
- A funcionalidade de "logout de todos os dispositivos" está fora do escopo desta feature.
