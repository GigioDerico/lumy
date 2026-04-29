# Feature Specification: Atualizar Serviço

**Feature Branch**: `016-update-service`  
**Created**: 2026-04-21  
**Status**: Draft  
**Input**: Função #18 — PUT /api/services/:id

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Atualizar Dados de Serviço Existente (Priority: P1)

Como administrador autenticado do salão, preciso atualizar preço, comissão e status de um serviço já cadastrado para manter o catálogo alinhado com regras comerciais e operação diária.

**Why this priority**: Ajustes de preço, comissão e disponibilidade são recorrentes na operação; sem essa ação, o catálogo fica desatualizado e impacta agenda, recepção e vendas.

**Independent Test**: Com JWT de admin válido e um serviço existente, enviar requisição de atualização com dados válidos deve retornar 200 com os campos atualizados e `updated_at`.

**Acceptance Scenarios**:

1. **Given** que o usuário é admin autenticado e o serviço existe no salão, **When** envia atualização válida de `price`, `commission_rate` e/ou `active`, **Then** o sistema atualiza o serviço e retorna 200 com os dados atualizados.
2. **Given** que a requisição não possui JWT válido, **When** tenta atualizar o serviço, **Then** o sistema bloqueia com erro de não autorizado.
3. **Given** que o usuário autenticado não é admin, **When** tenta atualizar o serviço, **Then** o sistema bloqueia com erro de permissão.
4. **Given** que o serviço informado não existe ou não pertence ao salão do usuário, **When** tenta atualizar, **Then** o sistema retorna erro de não encontrado.
5. **Given** que o payload contém valores inválidos de preço/comissão/status, **When** tenta atualizar, **Then** o sistema rejeita com erro de validação sem alterar o serviço.
6. **Given** que a atualização é concluída com sucesso, **When** o catálogo é consultado em seguida, **Then** os novos valores do serviço aparecem na listagem de serviços.

### Edge Cases

- Requisição com `id` inválido (não inteiro positivo) deve ser rejeitada por validação.
- Requisição sem nenhum campo atualizável deve ser rejeitada por validação.
- Requisição com `price` igual a zero ou negativo deve ser rejeitada.
- Requisição com `commission_rate` abaixo de 0 ou acima de 100 deve ser rejeitada.
- Requisição com tipos inválidos (`active` não booleano, números como texto inválido) deve ser rejeitada.
- Requisição para serviço removido logicamente não deve permitir atualização.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE permitir atualização de serviço apenas para usuários autenticados com perfil de administrador.
- **FR-002**: O sistema DEVE bloquear requisições sem JWT válido com erro de não autorizado.
- **FR-003**: O sistema DEVE bloquear requisições de usuários autenticados sem permissão de admin com erro de permissão.
- **FR-004**: O sistema DEVE localizar o serviço pelo identificador informado e validar que ele pertence ao salão do usuário autenticado.
- **FR-005**: O sistema DEVE rejeitar atualização quando o serviço não existir, estiver removido logicamente ou estiver fora do escopo do salão do usuário.
- **FR-006**: O sistema DEVE aceitar atualização parcial dos campos de serviço suportados pelo endpoint.
- **FR-007**: O sistema DEVE exigir ao menos um campo atualizável no payload para processar a atualização.
- **FR-008**: O sistema DEVE validar `price` como valor maior que zero quando informado.
- **FR-009**: O sistema DEVE validar `commission_rate` no intervalo de 0 a 100 quando informado.
- **FR-010**: O sistema DEVE validar `active` como valor booleano quando informado.
- **FR-011**: O sistema DEVE persistir a atualização e registrar nova data/hora de atualização do serviço.
- **FR-012**: O sistema DEVE retornar sucesso com status 200 e payload contendo `id`, `name`, `price`, `commission_rate`, `active` e `updated_at`.
- **FR-013**: O sistema DEVE manter compatibilidade com dependências de autenticação/perfis (Funções #1-5) e com a listagem de serviços (Função #16).

### Key Entities *(include if feature involves data)*

- **Serviço**: Item de catálogo do salão com nome, preço, comissão, status ativo/inativo e metadados de atualização.
- **Administrador do Salão**: Usuário autenticado com permissão para alterar serviços do próprio salão.
- **Catálogo de Serviços do Salão**: Conjunto de serviços que deve refletir os novos valores após a atualização.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das requisições válidas de admin para serviços existentes retornam 200 com os dados atualizados.
- **SC-002**: 100% das requisições sem autenticação válida são bloqueadas com erro de não autorizado.
- **SC-003**: 100% das requisições de usuários sem perfil admin são bloqueadas com erro de permissão.
- **SC-004**: 100% das requisições com payload inválido são rejeitadas sem alteração do serviço.
- **SC-005**: 100% das tentativas de atualização de serviço inexistente/fora do salão retornam erro de não encontrado.
- **SC-006**: Em até uma consulta subsequente ao catálogo, os dados atualizados do serviço são refletidos corretamente.

## Assumptions

- O endpoint aceita atualização parcial dos campos suportados.
- O serviço é identificado por um `id` inteiro positivo.
- A regra de escopo por salão segue o mesmo comportamento já adotado nas operações de serviços existentes.
- A listagem de serviços (Função #16) é a referência de verificação funcional após atualização.
