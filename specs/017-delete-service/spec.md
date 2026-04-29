# Feature Specification: Deletar Serviço

**Feature Branch**: `017-delete-service`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #19 — DELETE /api/services/:id

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Remover um Serviço do Catálogo (Priority: P1)

O administrador do salão precisa remover serviços que não são mais oferecidos. A remoção é lógica — o serviço deixa de aparecer no catálogo e nas consultas, mas o histórico de agendamentos vinculados permanece intacto. Somente administradores podem excluir serviços; recepcionistas não têm essa permissão.

**Why this priority**: Manter o catálogo atualizado é essencial para evitar que recepcionistas agendem serviços descontinuados. É a operação complementar ao cadastro de serviços.

**Independent Test**: Um administrador autenticado consegue excluir um serviço ativo; o serviço some da listagem de serviços; agendamentos anteriores vinculados a ele permanecem preservados.

**Acceptance Scenarios**:

1. **Given** que o administrador está autenticado e o serviço existe e está ativo, **When** ele solicita a exclusão do serviço, **Then** o sistema marca o serviço como excluído e retorna confirmação de sucesso.
2. **Given** que o serviço já foi excluído anteriormente, **When** o administrador tenta excluir novamente, **Then** o sistema retorna erro de não encontrado (o serviço já não existe na listagem ativa).
3. **Given** que o serviço não existe ou pertence a outro salão, **When** o administrador tenta excluí-lo, **Then** o sistema retorna erro de não encontrado.
4. **Given** que um recepcionista tenta excluir um serviço, **When** a requisição é processada, **Then** o sistema retorna erro de permissão.
5. **Given** que o usuário não está autenticado, **When** tenta excluir um serviço, **Then** o sistema retorna erro de não autorizado.
6. **Given** que o ID fornecido não é um identificador válido, **When** a requisição é processada, **Then** o sistema retorna erro de validação.

---

### Edge Cases

- Serviço com agendamentos futuros vinculados: exclusão é permitida — registros relacionados são preservados (sem cascade).
- Serviço com ID inválido (não-UUID): rejeitado com erro de validação antes de qualquer consulta ao banco.
- Dois admins tentando excluir o mesmo serviço simultaneamente: apenas uma operação tem efeito; a segunda retorna 404.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Somente usuários com perfil de administrador podem excluir serviços; outros perfis recebem erro de permissão.
- **FR-002**: A exclusão é lógica (soft delete) — o serviço não é removido fisicamente do banco, apenas marcado como excluído com a data/hora da operação.
- **FR-003**: Após exclusão, o serviço não deve aparecer em nenhuma listagem ou consulta de serviços ativos.
- **FR-004**: Registros relacionados (agendamentos, histórico financeiro) vinculados ao serviço excluído DEVEM ser preservados integralmente.
- **FR-005**: Tentar excluir um serviço já excluído ou inexistente DEVE retornar erro de não encontrado.
- **FR-006**: O sistema DEVE validar que o identificador fornecido é um UUID válido antes de consultar o banco.
- **FR-007**: A exclusão é restrita ao salão do administrador autenticado — não é possível excluir serviços de outro salão.

### Key Entities

- **Serviço**: Item do catálogo do salão. Identificado por UUID. Possui campo `deleted_at` (nulo quando ativo, preenchido com timestamp UTC quando excluído). A exclusão não afeta campos como nome, preço ou categoria.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A exclusão de um serviço é concluída em menos de 1 segundo em condições normais.
- **SC-002**: 100% das tentativas de exclusão por não-administradores são bloqueadas.
- **SC-003**: 100% dos registros relacionados (agendamentos, histórico) são preservados após exclusão de serviço.
- **SC-004**: O serviço excluído não aparece em nenhuma listagem de serviços ativos imediatamente após a operação.

## Assumptions

- A exclusão segue o mesmo padrão de soft delete já usado para clientes (`deleted_at = now()`).
- Serviços são isolados por `salon_id` — um admin só pode excluir serviços do próprio salão.
- O `id` do serviço é UUID (mesmo padrão dos outros recursos do sistema).
- Não há notificação ou cancelamento automático de agendamentos futuros — essa responsabilidade é do usuário que realiza a exclusão.
- A resposta de sucesso retorna apenas uma mensagem de confirmação, sem o registro excluído.
