# Feature Specification: Registro de Novo Usuário

**Feature Branch**: `002-user-registration`  
**Created**: 2026-04-19  
**Status**: Draft  
**Input**: Um novo usuário cria uma conta na plataforma Lumy fornecendo nome, e-mail, senha e papel, passando por validações de unicidade e força de senha.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Registro bem-sucedido (Priority: P1)

Um novo usuário preenche o formulário de cadastro com dados válidos e obtém uma conta ativa na plataforma, pronta para uso.

**Why this priority**: Sem registro não há usuários no sistema. É o ponto de entrada de toda a base de usuários do Lumy.

**Independent Test**: Submeter nome, e-mail único e senha forte válidos → verificar que a conta é criada e os dados básicos do novo usuário são retornados (id, nome, e-mail, papel, data de criação).

**Acceptance Scenarios**:

1. **Given** um visitante com dados válidos (nome 3-255 chars, e-mail único válido, senha forte), **When** ele submete o formulário de registro, **Then** sua conta é criada como ativa e os dados do perfil são retornados.
2. **Given** uma conta recém-criada, **When** o usuário tenta fazer login com as credenciais registradas, **Then** o acesso é concedido normalmente.

---

### User Story 2 - Rejeição de dados inválidos (Priority: P1)

O sistema recusa registros com campos ausentes, e-mail já cadastrado ou senha que não atende aos requisitos de segurança, informando o motivo de forma clara.

**Why this priority**: Validação é parte inseparável do registro — sem ela, dados corrompidos ou contas duplicadas comprometem a integridade do sistema.

**Independent Test**: Submeter e-mail já cadastrado → verificar rejeição com mensagem "E-mail já registrado". Submeter senha sem caractere especial → verificar rejeição com mensagem de requisitos de senha.

**Acceptance Scenarios**:

1. **Given** um e-mail já cadastrado, **When** submetido no registro, **Then** o sistema rejeita com mensagem indicando e-mail já em uso.
2. **Given** uma senha que não atende aos requisitos (mín. 8 chars, maiúscula, minúscula, número, especial), **When** submetida no registro, **Then** o sistema rejeita listando os requisitos não atendidos.
3. **Given** campos obrigatórios ausentes (nome, e-mail ou senha), **When** o formulário é submetido incompleto, **Then** o sistema identifica e informa os campos faltantes sem processar o registro.

---

### Edge Cases

- O que acontece com tentativas de registro excessivas (rate limiting por IP)?
- O que acontece se o serviço de autenticação ficar indisponível durante o registro?
- O que acontece com e-mails em formatos incomuns mas tecnicamente válidos?
- Como são tratadas diferenças de capitalização no e-mail (ex: User@email.com vs user@email.com)?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE permitir que novos usuários se cadastrem fornecendo nome, e-mail e senha.
- **FR-002**: O sistema DEVE validar o formato do e-mail (válido, único no sistema, máx. 255 caracteres).
- **FR-003**: O sistema DEVE validar a força da senha: mínimo 8 caracteres, contendo ao menos uma letra maiúscula, uma minúscula, um número e um caractere especial.
- **FR-004**: O sistema DEVE validar o nome: mínimo 3 e máximo 255 caracteres.
- **FR-005**: O sistema DEVE rejeitar registros com e-mail já cadastrado com mensagem clara, sem revelar outros dados do usuário existente.
- **FR-006**: O sistema DEVE rejeitar registros com campos obrigatórios ausentes, identificando quais campos estão faltando.
- **FR-007**: O sistema DEVE criar a conta como ativa por padrão.
- **FR-008**: O sistema DEVE retornar os dados básicos do usuário criado (identificador, nome, e-mail, papel e data de criação) após registro bem-sucedido.
- **FR-009**: O sistema DEVE limitar tentativas de registro excessivas por origem. Essa responsabilidade é da infraestrutura (Supabase Auth rate limits nativos) — nenhum código de rate limiting é implementado na feature.
- **FR-010**: O registro é público e destinado exclusivamente ao dono do salão. O papel `admin` é atribuído automaticamente pelo sistema — o usuário não escolhe seu papel no momento do cadastro. Contas para profissionais e recepcionistas são criadas por convite do admin (feature separada).

### Key Entities *(include if feature involves data)*

- **Usuário**: Entidade cadastrável com nome, e-mail único, credencial de acesso protegida, papel no sistema e estado ativo/inativo.
- **Salão**: Criado automaticamente durante o registro do admin. O formulário coleta nome e dados básicos do salão junto com os dados do usuário. O `salon_id` gerado é vinculado ao perfil do admin no momento da criação — nunca existe admin sem salão associado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um novo usuário completa o registro com dados válidos em menos de 30 segundos.
- **SC-002**: 100% dos e-mails duplicados são rejeitados antes de criar a conta.
- **SC-003**: 100% das senhas que não atendem aos requisitos de segurança são rejeitadas com feedback descritivo.
- **SC-004**: Campos ausentes são identificados e comunicados ao usuário sem processar o cadastro.
- **SC-005**: A conta criada está imediatamente disponível para login após registro bem-sucedido.

## Clarifications

### Session 2026-04-19

- Q: Quem pode se registrar e como o papel é atribuído? → A: Auto-registro público exclusivo para donos de salão; papel `admin` fixo — staff é criado por convite (feature separada)
- Q: Como o usuário se associa a um salão durante o registro? → A: Registro cria um novo salão automaticamente; formulário coleta nome e dados básicos do salão junto com os dados do admin
- Q: Rate limiting é responsabilidade desta feature ou da infraestrutura? → A: Infraestrutura (Supabase Auth rate limits nativos) — zero código extra na feature

## Assumptions

- E-mails são normalizados para letras minúsculas antes da verificação de unicidade (user@email.com e User@Email.com são considerados o mesmo e-mail).
- A credencial de acesso é armazenada de forma protegida (nunca em texto plano).
- O sistema de autenticação é provido pelo Supabase Auth conforme definido na Constitution do projeto.
- Rate limiting de registros excessivos é responsabilidade exclusiva da infraestrutura (Supabase Auth); nenhum código de controle de taxa é implementado na feature.
- Verificação de e-mail pós-cadastro (confirmação por link) está fora do escopo deste feature.
- O formulário de registro utiliza os componentes do design system Lumy (shadcn/ui preset Nova) para consistência visual com o restante da plataforma.
