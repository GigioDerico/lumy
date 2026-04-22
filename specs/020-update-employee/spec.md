# Feature Specification: Atualizar Funcionário

**Feature Branch**: `020-update-employee`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #22 — PUT /api/employees/:id

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Editar Dados de um Funcionário (Priority: P1)

O administrador do salão precisa corrigir ou atualizar informações de funcionários existentes — nome, e-mail e telefone — sem precisar excluí-los e recadastrá-los. A atualização é parcial: apenas os campos informados são alterados. Somente administradores podem editar funcionários.

**Why this priority**: Erros de cadastro e mudanças de dados (troca de e-mail, número de telefone, correção de nome) são rotineiros. Sem essa funcionalidade, o admin seria forçado a excluir e recriar o funcionário, perdendo o histórico de atendimentos.

**Independent Test**: Um administrador autenticado consegue atualizar o nome de um funcionário existente; a listagem de funcionários reflete imediatamente o novo nome.

**Acceptance Scenarios**:

1. **Given** que o administrador está autenticado e o funcionário existe, **When** ele envia nome atualizado, **Then** o sistema atualiza o funcionário e retorna os dados atualizados com 200.
2. **Given** que o administrador informa apenas o e-mail para atualizar, **When** a requisição é processada, **Then** apenas o e-mail é alterado; os demais campos permanecem inalterados.
3. **Given** que o administrador informa apenas o telefone para atualizar, **When** a requisição é processada, **Then** apenas o telefone é alterado.
4. **Given** que o administrador informa um nome com menos de 3 caracteres, **When** a requisição é processada, **Then** o sistema retorna erro de validação.
5. **Given** que o administrador informa um e-mail com formato inválido, **When** a requisição é processada, **Then** o sistema retorna erro de validação.
6. **Given** que o administrador informa um e-mail já utilizado por outro funcionário ativo do mesmo salão, **When** a requisição é processada, **Then** o sistema retorna erro de e-mail duplicado.
7. **Given** que o funcionário não existe ou foi excluído, **When** o administrador tenta atualizá-lo, **Then** o sistema retorna erro de não encontrado.
8. **Given** que o funcionário pertence a outro salão, **When** o administrador tenta atualizá-lo, **Then** o sistema retorna erro de não encontrado.
9. **Given** que um recepcionista tenta atualizar um funcionário, **When** a requisição é processada, **Then** o sistema retorna erro de permissão.
10. **Given** que o usuário não está autenticado, **When** tenta atualizar um funcionário, **Then** o sistema retorna erro de não autorizado.
11. **Given** que nenhum campo é informado no body, **When** a requisição é processada, **Then** o sistema retorna erro de validação indicando que ao menos um campo deve ser fornecido.

---

### Edge Cases

- Atualização com nome igual ao atual: operação bem-sucedida (idempotente para os dados não alterados).
- Atualização com e-mail igual ao do próprio funcionário: não é tratado como duplicata.
- ID do funcionário inválido (não-integer, zero ou negativo): rejeitado com erro de validação antes de qualquer consulta.
- Body com campos extras não reconhecidos: ignorados silenciosamente.
- Atualização simultânea por dois admins: o último UPDATE vence (sem lock otimista).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Somente usuários com perfil de administrador podem atualizar funcionários; outros perfis recebem erro de permissão.
- **FR-002**: A atualização é parcial — apenas os campos informados (`name`, `email`, `phone`) são atualizados; campos ausentes permanecem inalterados.
- **FR-003**: O campo `name`, quando informado, deve ter entre 3 e 255 caracteres; espaços nas extremidades são removidos automaticamente.
- **FR-004**: O campo `email`, quando informado, deve ter formato válido e não pode duplicar o e-mail de outro funcionário ativo do mesmo salão (exceto o próprio funcionário).
- **FR-005**: O campo `phone`, quando informado, deve seguir o formato brasileiro (DDD + 8 ou 9 dígitos).
- **FR-006**: O body deve conter ao menos um dos campos (`name`, `email` ou `phone`); body vazio ou sem campos reconhecidos retorna erro de validação.
- **FR-007**: O funcionário é identificado pelo seu `id` público (integer) na URL; o sistema verifica que pertence ao salão do admin autenticado e que não está excluído.
- **FR-008**: A resposta de sucesso retorna os dados atualizados do funcionário, incluindo o timestamp de atualização.

### Key Entities

- **Funcionário (Employee)**: Membro da equipe do salão. Identificado pelo `id` público (integer) na URL. Campos atualizáveis: `name`, `email`, `phone`. A atualização registra o timestamp em `updated_at`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A atualização de dados de um funcionário é concluída em menos de 1 segundo em condições normais.
- **SC-002**: 100% das tentativas de atualização por não-administradores são bloqueadas.
- **SC-003**: 100% dos campos inválidos (nome curto, e-mail malformado, telefone fora do padrão) são rejeitados antes de qualquer operação de escrita.
- **SC-004**: Os dados atualizados do funcionário refletem na listagem imediatamente após a operação.

## Assumptions

- O `id` na URL é o `public_id` integer do funcionário (padrão do projeto, conforme feature 018).
- A atualização não permite alterar `user_id` — vínculo com conta de acesso é imutável após o cadastro (escopo desta feature).
- O campo `updated_at` existe na tabela `employees` — será adicionado via migration se necessário.
- A verificação de e-mail duplicado exclui o próprio funcionário (permite "salvar sem mudar o e-mail").
- Nenhuma notificação é enviada ao funcionário após a atualização.
