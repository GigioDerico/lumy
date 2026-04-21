# Feature Specification: Atualizar Cliente

**Feature Branch**: `009-update-customer`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: PUT /api/customers/:id — atualização completa dos dados de um cliente existente

## Clarifications

### Session 2026-04-21

- Q: A feature inclui interface frontend de edição ou é apenas o endpoint API? → A: Incluir dialog/drawer de edição na página `/clientes`, seguindo o padrão do dialog de criação (feature #10)

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Editar Dados de um Cliente (Priority: P1)

A recepcionista ou admin precisa corrigir ou atualizar as informações de um cliente já cadastrado: nome, e-mail, telefone e/ou preferências. As mesmas regras de validação do cadastro se aplicam, incluindo unicidade de e-mail no salão. A edição é feita por meio de um dialog na página `/clientes`, pré-preenchido com os dados atuais do cliente.

**Why this priority**: Erros de digitação ou mudanças de contato são frequentes no dia-a-dia de um salão; sem edição o único recurso seria excluir e recadastrar.

**Independent Test**: `PUT /api/customers/:id` com body `{ "name": "Carol Silva" }` retorna 200 com o objeto cliente atualizado incluindo `updated_at`.

**Acceptance Scenarios**:

1. **Given** usuário autenticado como admin ou receptionist, **When** envia PUT com `id` válido e body com campos válidos, **Then** recebe 200 com objeto cliente atualizado (`id`, `name`, `email`, `phone`, `preferences`, `updated_at`)
2. **Given** usuário autenticado, **When** envia PUT com `id` de cliente que não existe no salão, **Then** recebe 404 com código `not_found`
3. **Given** usuário autenticado, **When** envia PUT com `id` de cliente de outro salão, **Then** recebe 404 (isolamento multi-tenant — não expõe que o cliente existe em outro salão)
4. **Given** usuário autenticado, **When** envia PUT com `name` menor que 3 caracteres, **Then** recebe 400 com código `validation_error`
5. **Given** usuário autenticado, **When** envia PUT com `email` inválido, **Then** recebe 400 com código `validation_error`
6. **Given** usuário autenticado, **When** envia PUT com `email` já usado por outro cliente do mesmo salão, **Then** recebe 409 com código `duplicate_email`
7. **Given** usuário autenticado, **When** envia PUT com `email` igual ao e-mail atual do próprio cliente, **Then** recebe 200 (sem conflito de unicidade consigo mesmo)
8. **Given** usuário não autenticado, **When** envia PUT /api/customers/:id, **Then** recebe 401
9. **Given** usuário autenticado com role não autorizado, **When** envia PUT, **Then** recebe 403
10. **Given** usuário autenticado, **When** envia PUT com `id` inválido (não-uuid), **Then** recebe 400
11. **Given** recepcionista na página `/clientes`, **When** clica em editar em um cliente e submete o dialog com dados válidos, **Then** vê a lista atualizada com os novos dados sem recarregar a página

---

### Edge Cases

- `id` não-uuid no path → 400 `validation_error`
- Body vazio `{}` → 400 por ausência do campo obrigatório `name`
- Campos extras desconhecidos no body → ignorados silenciosamente
- `email` null explícito → remove o e-mail do cliente (null)
- `preferences` null explícito → remove as preferências do cliente (null)
- Cliente com `deleted_at` preenchido → 404 (soft deleted não pode ser editado)
- Verificação de `email` duplicado exclui o próprio cliente da checagem
- Dialog de edição pré-preenchido com os dados atuais; cancelar não altera dados

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE atualizar os dados do cliente identificado pelo `id` no path
- **FR-002**: O sistema DEVE verificar que o cliente pertence ao salão do usuário autenticado antes de atualizar (multi-tenancy)
- **FR-003**: O campo `name` é obrigatório, deve ter entre 3 e 255 caracteres; espaços extras nas bordas devem ser removidos
- **FR-004**: O campo `email`, quando enviado, deve ser um endereço de e-mail válido
- **FR-005**: O campo `email` deve ser único dentro do mesmo salão, excluindo o próprio cliente da verificação
- **FR-006**: Os campos `email`, `phone` e `preferences` aceitam `null` explícito para remover o valor existente
- **FR-007**: Quando enviado, `phone` deve seguir o formato de telefone brasileiro
- **FR-008**: O sistema DEVE retornar 200 com o objeto atualizado: `id`, `name`, `email`, `phone`, `preferences`, `updated_at`
- **FR-009**: O sistema DEVE retornar 404 com código `not_found` quando o cliente não existe ou pertence a outro salão
- **FR-010**: O sistema DEVE retornar 400 com código `validation_error` para `id` inválido ou campos inválidos
- **FR-011**: O sistema DEVE retornar 409 com código `duplicate_email` para e-mail duplicado no salão (exceto o próprio cliente)
- **FR-012**: O sistema DEVE retornar 401 para requisições sem autenticação válida
- **FR-013**: O sistema DEVE retornar 403 para usuários com roles não autorizados
- **FR-014**: Campos extras não reconhecidos no body devem ser ignorados
- **FR-015**: A interface DEVE exibir um dialog/drawer de edição na página `/clientes`, pré-preenchido com os dados atuais do cliente, seguindo o mesmo padrão visual do dialog de criação

### Key Entities

- **Customer**: cliente existente; os campos `name`, `email`, `phone`, `preferences` são atualizáveis; `updated_at` é atualizado automaticamente
- **Path Parameter**: `id` (uuid) — identifica o cliente a ser atualizado

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A atualização é concluída em menos de 1 segundo em condições normais
- **SC-002**: 100% das tentativas de atualizar cliente de outro salão retornam 404 (sem vazar dados)
- **SC-003**: 100% das tentativas com e-mail duplicado (exceto o próprio) retornam 409
- **SC-004**: Atualizar o e-mail para o mesmo valor atual sempre retorna 200 (sem falso positivo de duplicata)
- **SC-005**: O campo `updated_at` reflete o momento exato da atualização em 100% das respostas
- **SC-006**: A lista de clientes reflete os dados atualizados imediatamente após confirmação no dialog, sem recarregar a página

## Assumptions

- Roles autorizados: `admin` e `receptionist`
- O `id` no path é uuid — validado antes da query ao banco
- A tabela `customers` já possui coluna `updated_at` (ou será adicionada via migration se necessário)
- O response retorna `updated_at` em vez de `created_at` (diferente do endpoint POST)
- Atualização parcial não é suportada — todos os campos editáveis devem ser enviados (ou `null` para limpar); comportamento PUT completo
- `preferences.favorite_services` são IDs numéricos; não há validação de existência dos serviços referenciados
- O dialog de edição reutiliza os mesmos componentes visuais do dialog de criação (feature #10)
