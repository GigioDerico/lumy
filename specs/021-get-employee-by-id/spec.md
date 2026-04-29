# Feature Specification: Buscar Funcionário por ID

**Feature Branch**: `021-get-employee-by-id`  
**Created**: 2026-04-22  
**Status**: Draft  
**Input**: Função #23 — GET /api/employees/:id

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar Detalhes de um Funcionário com Métricas (Priority: P1)

O administrador do salão precisa abrir os detalhes de um funcionário específico para visualizar os dados cadastrais e seus indicadores de desempenho (`total_services` e `total_commissions`) em um único endpoint.

**Why this priority**: Sem esta consulta individual, a interface não consegue abrir visão detalhada do funcionário, prejudicando análise, auditoria de dados e preparação de ações de edição/reativação.

**Independent Test**: Um administrador autenticado solicita `GET /api/employees/:id` para um funcionário existente do seu salão e recebe 200 com os dados corretos, incluindo os totais calculados.

**Acceptance Scenarios**:

1. **Given** que o administrador está autenticado e o funcionário existe no mesmo salão, **When** solicita `GET /api/employees/:id`, **Then** o sistema retorna 200 com `id`, `name`, `email`, `phone`, `user_id`, `total_services`, `total_commissions` e `created_at`.
2. **Given** que o funcionário existe mas não possui serviços realizados, **When** a consulta é executada, **Then** o sistema retorna `total_services = 0` e `total_commissions = 0.00`.
3. **Given** que o funcionário não existe, foi excluído logicamente ou pertence a outro salão, **When** o administrador consulta por ID, **Then** o sistema retorna erro de não encontrado.
4. **Given** que o ID informado é inválido (não inteiro positivo), **When** a requisição é processada, **Then** o sistema retorna erro de validação.
5. **Given** que o usuário não está autenticado, **When** tenta consultar o funcionário por ID, **Then** o sistema retorna erro de não autorizado.
6. **Given** que o usuário autenticado não é administrador, **When** tenta consultar o funcionário por ID, **Then** o sistema retorna erro de permissão.

### Edge Cases

- Funcionário sem vínculo de conta (`user_id` nulo): resposta deve retornar `user_id: null` sem erro.
- Funcionário com `user_id` interno vinculado, mas sem `profiles.public_id` correspondente: resposta deve retornar `user_id: null` sem erro.
- Funcionário com e-mail ou telefone nulos: resposta retorna `null` para os campos ausentes.
- Funcionário com alta volumetria de atendimentos: totais devem ser calculados corretamente sem duplicidade.
- Consulta simultânea por múltiplos admins ao mesmo funcionário: endpoint deve ser somente leitura e consistente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE exigir autenticação JWT válida para acessar `GET /api/employees/:id`.
- **FR-002**: O sistema DEVE permitir acesso apenas para usuários com perfil de administrador ativo.
- **FR-003**: O parâmetro `id` da rota DEVE ser validado como inteiro positivo.
- **FR-004**: O sistema DEVE buscar o funcionário pelo `public_id` informado e restringir a consulta ao `salon_id` do admin autenticado.
- **FR-005**: O sistema NÃO DEVE retornar funcionários com `deleted_at IS NOT NULL`.
- **FR-006**: Quando o funcionário não for encontrado no escopo do salão, o sistema DEVE retornar erro de não encontrado.
- **FR-007**: O endpoint DEVE calcular `total_services` (quantidade de serviços realizados pelo funcionário).
- **FR-008**: O endpoint DEVE calcular `total_commissions` com a mesma regra da Função #20 (somatório por `cashier_ticket_items` não deletados vinculados ao funcionário), retornando valor monetário em reais com 2 casas decimais.
- **FR-009**: A resposta de sucesso DEVE incluir: `id`, `name`, `email`, `phone`, `user_id`, `total_services`, `total_commissions` e `created_at`.
- **FR-010**: O campo `user_id` na resposta DEVE refletir o identificador público integer do perfil vinculado; quando não houver vínculo ou quando houver inconsistência sem `profiles.public_id` correspondente, DEVE retornar `null`.
- **FR-011**: O endpoint DEVE retornar status 200 em sucesso e manter compatibilidade com as regras de autenticação/autorização das Funções #1-5.
- **FR-012**: Para funcionário inexistente, deletado ou de outro salão, o endpoint DEVE responder `404` com `error: "not_found"`.
- **FR-013**: Para `id` de rota inválido, o endpoint DEVE responder `400` com `error: "validation_error"` e `details: "id inválido"`.

### Key Entities

- **Funcionário (Employee)**: Registro de membro da equipe no salão, identificado por `public_id` (exposto como `id`), com dados cadastrais e vínculo opcional com perfil de usuário.
- **Métricas do Funcionário**: Agregados calculados para um funcionário específico — `total_services` e `total_commissions`.
- **Perfil (Profile)**: Entidade de autenticação/autorização usada para validar acesso admin e para expor `user_id` público quando houver vínculo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das consultas válidas de admin para funcionários existentes retornam 200 com payload completo e consistente.
- **SC-002**: 100% das consultas por usuários sem autenticação válida são bloqueadas com erro de não autorizado.
- **SC-003**: 100% das consultas por usuários sem perfil admin são bloqueadas com erro de permissão.
- **SC-004**: 100% das consultas com `id` inválido são rejeitadas com erro de validação antes de executar cálculo de métricas.
- **SC-005**: O tempo de resposta da consulta individual do funcionário é menor que 1 segundo em condições normais.

## Assumptions

- O `id` de rota corresponde ao `public_id` integer do funcionário (padrão já utilizado nas features 018, 019 e 020).
- O cálculo de `total_services` e `total_commissions` segue exatamente a mesma regra da Função #20 (feature 018), garantindo consistência entre lista e detalhe.
- `total_commissions` é retornado em reais na API (não em centavos).
- Funcionários de outros salões não devem ser inferíveis; o sistema responde como não encontrado para preservar isolamento de dados.

## Clarifications

### Session 2026-04-22

- Q: Qual regra usar para calcular `total_services` e `total_commissions` no detalhe? → A: Reutilizar exatamente a mesma regra da Função #20 (itens de `cashier_ticket_items` não deletados vinculados ao funcionário).
- Q: Qual resposta para funcionário fora de escopo/não existente? → A: Retornar `404` com `error: "not_found"` para inexistente, deletado ou de outro salão.
- Q: Como tratar inconsistência de vínculo de perfil para `user_id` na resposta? → A: Se não houver `profiles.public_id` correspondente, retornar `user_id: null` e manter `200`.
- Q: Qual contrato para `id` inválido na rota? → A: Retornar `400` com `error: "validation_error"` e `details: "id inválido"`.
