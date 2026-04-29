# Feature Specification: Deletar Cliente

**Feature Branch**: `011-delete-customer`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: DELETE /api/customers/:id — exclusão lógica (soft delete) de um cliente existente

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Remover um Cliente do Cadastro (Priority: P1)

O admin precisa remover um cliente do sistema — por exemplo, cadastro duplicado, cliente desistiu ou dados incorretos irrecuperáveis. A exclusão é lógica: o registro permanece no banco para preservar o histórico de atendimentos e financeiro, mas o cliente deixa de aparecer em listagens e buscas.

**Why this priority**: Sem exclusão, o admin não tem como remover clientes incorretos ou duplicados, poluindo a base e causando confusão operacional.

**Independent Test**: `DELETE /api/customers/:id` com `id` válido e usuário admin retorna 200 com mensagem de confirmação; o cliente não aparece mais na listagem `GET /api/customers`.

**Acceptance Scenarios**:

1. **Given** usuário autenticado como admin, **When** envia DELETE com `id` válido de cliente do próprio salão, **Then** recebe 200 com `{ "message": "Cliente deletado com sucesso" }`
2. **Given** usuário autenticado, **When** envia DELETE com `id` de cliente que não existe no salão, **Then** recebe 404 com código `not_found`
3. **Given** usuário autenticado, **When** envia DELETE com `id` de cliente de outro salão, **Then** recebe 404 (isolamento multi-tenant — não expõe que o cliente existe em outro salão)
4. **Given** usuário autenticado, **When** envia DELETE com `id` de cliente já excluído, **Then** recebe 404 com código `not_found`
5. **Given** usuário autenticado, **When** envia DELETE com `id` inválido (não-uuid), **Then** recebe 400 com código `validation_error`
6. **Given** usuário não autenticado, **When** envia DELETE /api/customers/:id, **Then** recebe 401
7. **Given** usuário autenticado com role `receptionist`, **When** envia DELETE, **Then** recebe 403 (apenas admin pode deletar)
8. **Given** admin exclui um cliente com agendamentos no histórico, **When** busca agendamentos antigos, **Then** registros históricos são preservados (soft delete não remove dados relacionados)

---

### Edge Cases

- `id` não-uuid no path → 400 `validation_error`
- Cliente já com `deleted_at` preenchido → 404 (idempotência: não reprocessar)
- Cliente de outro salão → 404 (sem vazar existência)
- Cliente com agendamentos ou comandas → exclusão permitida; dados relacionados são preservados para histórico financeiro
- Botão de exclusão visível apenas para usuários com role admin na página de detalhe do cliente

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE realizar a exclusão lógica do cliente identificado pelo `id` no path, preenchendo `deleted_at` com o momento atual
- **FR-002**: O sistema DEVE verificar que o cliente pertence ao salão do usuário autenticado antes de excluir (multi-tenancy)
- **FR-003**: O sistema DEVE retornar 200 com mensagem `{ "message": "Cliente deletado com sucesso" }` após exclusão bem-sucedida
- **FR-004**: O sistema DEVE retornar 404 com código `not_found` quando o cliente não existe, pertence a outro salão, ou já está excluído
- **FR-005**: O sistema DEVE retornar 400 com código `validation_error` quando o `id` não for um UUID válido
- **FR-006**: O sistema DEVE retornar 401 para requisições sem autenticação válida
- **FR-007**: O sistema DEVE retornar 403 para usuários com role diferente de `admin` (apenas admins podem excluir clientes)
- **FR-008**: A exclusão NÃO deve remover fisicamente nenhum registro — apenas preencher `deleted_at`
- **FR-009**: Registros relacionados (agendamentos, comandas) DEVEM ser preservados após a exclusão do cliente
- **FR-010**: A interface DEVE exibir botão de exclusão na página de detalhe do cliente (`/clientes/[id]`), visível apenas para usuários com role admin, com confirmação antes de executar

### Key Entities

- **Customer**: cliente existente; campo `deleted_at` é preenchido na exclusão
- **Path Parameter**: `id` (uuid) — identifica o cliente a ser excluído

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A exclusão é concluída em menos de 1 segundo em condições normais
- **SC-002**: 100% das tentativas de excluir cliente de outro salão retornam 404 (sem vazar dados)
- **SC-003**: 100% das exclusões bem-sucedidas resultam em cliente invisível em listagens e buscas
- **SC-004**: 0% dos registros relacionados (agendamentos, comandas) são removidos após exclusão de cliente
- **SC-005**: 100% das tentativas por usuários com role `receptionist` retornam 403

## Assumptions

- Role autorizado para exclusão: apenas `admin` (receptionist NÃO pode deletar)
- O `id` no path é uuid — validado antes da query ao banco
- Soft delete: apenas `deleted_at` é preenchido; nenhum dado físico é removido
- Exclusão é idempotente do ponto de vista de dados: tentar deletar um cliente já deletado retorna 404
- Agendamentos e comandas vinculados ao cliente são preservados para integridade do histórico financeiro
- O botão de exclusão na UI exibe um dialog de confirmação antes de executar a ação
- Após exclusão bem-sucedida na UI, o usuário é redirecionado para a listagem `/clientes`
