# Feature Specification: Criar Funcionário

**Feature Branch**: `019-create-employee`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #21 — POST /api/employees

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cadastrar um Novo Funcionário no Salão (Priority: P1)

O administrador do salão precisa cadastrar novos funcionários para que eles apareçam na listagem e possam ser vinculados a atendimentos e comandas. O cadastro exige nome obrigatório; e-mail, telefone e vínculo com conta de acesso são opcionais. Somente administradores podem cadastrar funcionários.

**Why this priority**: Sem o cadastro de funcionários, o salão não consegue associar atendimentos a membros da equipe, tornando inoperante o módulo de gestão de equipe e o cálculo de comissões.

**Independent Test**: Um administrador autenticado consegue cadastrar um novo funcionário informando apenas o nome; o funcionário aparece na listagem imediatamente após o cadastro.

**Acceptance Scenarios**:

1. **Given** que o administrador está autenticado e informa nome válido, **When** ele solicita o cadastro do funcionário, **Then** o sistema cria o funcionário e retorna os dados com confirmação de criação.
2. **Given** que o administrador informa nome, e-mail e telefone válidos, **When** ele solicita o cadastro, **Then** o sistema cria o funcionário com todos os campos e retorna 201.
3. **Given** que o administrador informa um nome com menos de 3 caracteres, **When** a requisição é processada, **Then** o sistema retorna erro de validação.
4. **Given** que o administrador informa um e-mail com formato inválido, **When** a requisição é processada, **Then** o sistema retorna erro de validação.
5. **Given** que o administrador informa um telefone fora do formato brasileiro, **When** a requisição é processada, **Then** o sistema retorna erro de validação.
6. **Given** que o administrador informa um `user_id` (integer público) que não corresponde a nenhum perfil existente, **When** a requisição é processada, **Then** o sistema retorna erro de validação indicando que o usuário não foi encontrado.
7. **Given** que um recepcionista tenta cadastrar um funcionário, **When** a requisição é processada, **Then** o sistema retorna erro de permissão.
8. **Given** que o usuário não está autenticado, **When** tenta cadastrar um funcionário, **Then** o sistema retorna erro de não autorizado.
9. **Given** que já existe um funcionário ativo com o mesmo e-mail no salão, **When** o administrador tenta cadastrar outro com o mesmo e-mail, **Then** o sistema retorna erro de e-mail duplicado.

---

### Edge Cases

- Nome com espaços nas extremidades: deve ser armazenado com espaços removidos (trim).
- `user_id` (integer público do perfil) referencia a conta de login do funcionário — opcional; um funcionário pode existir sem ter acesso ao sistema.
- Tentativa de vincular um `user_id` já associado a qualquer funcionário ativo (em qualquer salão): retorna erro de conflito — um perfil só pode ser funcionário de um único salão.
- Corpo da requisição ausente ou malformado: retorna erro de validação.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Somente usuários com perfil de administrador podem cadastrar funcionários; outros perfis recebem erro de permissão.
- **FR-002**: O campo `name` é obrigatório e deve ter entre 3 e 255 caracteres; espaços nas extremidades são removidos automaticamente.
- **FR-003**: Os campos `email`, `phone` e `user_id` são opcionais; quando informados, são validados individualmente antes do cadastro.
- **FR-004**: O `email`, quando informado, deve ter formato válido; e-mail duplicado no mesmo salão (entre funcionários ativos) é rejeitado com erro de conflito.
- **FR-005**: O `phone`, quando informado, deve seguir o formato brasileiro (com ou sem formatação: DDD + 8 ou 9 dígitos).
- **FR-006**: O `user_id`, quando informado como integer público (`public_id` do perfil), deve corresponder a um perfil existente; caso contrário, retorna erro de validação. O sistema resolve internamente o UUID do auth.
- **FR-007**: O funcionário é criado vinculado ao `salon_id` do administrador autenticado — não é possível criar funcionários para outro salão.
- **FR-008**: A resposta de sucesso retorna os dados do funcionário criado com status 201, incluindo o `id` público gerado.

### Key Entities

- **Funcionário (Employee)**: Novo membro da equipe do salão. Campos na criação: `name` (obrigatório), `email` (opcional), `phone` (opcional), `user_id` (opcional — integer público do perfil, vínculo com conta de acesso). Automaticamente vinculado ao `salon_id` do admin. Identificado pelo `id` público (integer) na response.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O cadastro de um funcionário é concluído em menos de 1 segundo em condições normais.
- **SC-002**: 100% das tentativas de cadastro por não-administradores são bloqueadas.
- **SC-003**: 100% dos campos inválidos (nome curto, e-mail malformado, telefone fora do padrão, user_id inexistente) são rejeitados com mensagem de erro clara antes de qualquer operação de escrita.
- **SC-004**: O funcionário cadastrado aparece imediatamente na listagem de funcionários ativos do salão.

## Assumptions

- O `user_id` na request é o `public_id` integer do perfil (`profiles.public_id`); requer adicionar coluna `public_id integer GENERATED ALWAYS AS IDENTITY` à tabela `profiles` via migration.
- O sistema resolve o `public_id` para o UUID interno do `auth.users` antes de gravar em `employees.user_id`.
- Um `user_id` pode estar vinculado a no máximo um funcionário ativo em todo o sistema (unicidade global, não por salão).
- Não há notificação enviada ao usuário vinculado via `user_id` após o cadastro.
- O campo `updated_at` não é exposto na response, apenas `created_at`.
- E-mail único é verificado apenas dentro do mesmo salão (funcionários de salões diferentes podem ter o mesmo e-mail).

## Clarifications

### Session 2026-04-22

- Q: Qual é o tipo/formato do `user_id` na request? → A: Integer `public_id` do perfil (`profiles.public_id`); requer migration para adicionar essa coluna a `profiles`.
- Q: A unicidade de `user_id` é por salão ou global? → A: Global — um perfil só pode ser funcionário ativo de um único salão; requer unique index em `employees.user_id` WHERE deleted_at IS NULL.
