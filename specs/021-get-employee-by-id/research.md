# Research: Buscar Funcionário por ID

**Branch**: `021-get-employee-by-id` | **Date**: 2026-04-22

## Decision 1: Implementar GET no arquivo `app/api/employees/[id]/route.ts`

- **Decision**: Adicionar `export async function GET()` no mesmo arquivo que já contém o `PUT`.
- **Rationale**: A rota é a mesma (`/api/employees/:id`) e já existe fluxo consolidado de auth/admin/tenant nesse módulo. Reuso reduz duplicação e risco de divergência.
- **Alternatives considered**: Criar novo arquivo/endpoint dedicado para detalhe (`/api/employees/detail/:id`) — rejeitado por quebrar padrão REST e aumentar complexidade.

## Decision 2: Calcular métricas por função SQL RPC dedicada

- **Decision**: Criar migration com função `public.get_employee_detail(p_salon_id, p_employee_public_id)` para retornar payload completo com agregações.
- **Rationale**: A Função #23 exige regra de comissão idêntica à Função #20. Centralizar em SQL evita inconsistência de cálculo em JavaScript, reduz transferência de dados e mantém precisão de centavos.
- **Alternatives considered**:
  - Buscar itens e somar no Node.js — rejeitado por risco de divergência numérica e maior payload.
  - Reusar `get_employees_list` e filtrar no app — rejeitado porque a função atual não filtra por `public_id`.

## Decision 3: Contrato de erros alinhado ao padrão atual do módulo

- **Decision**: Manter padrões já usados em employees/services/customers:
  - `400 validation_error` para ID inválido,
  - `401 unauthorized`,
  - `403 forbidden`,
  - `404 not_found` para fora de escopo/inexistente,
  - `500 internal_error` para falhas inesperadas.
- **Rationale**: Consistência de contratos entre endpoints reduz lógica condicional no frontend e acelera debug.
- **Alternatives considered**: Usar `422 invalid_params` para rota inválida — rejeitado por inconsistente com `PUT /api/employees/:id`.

## Decision 4: `user_id` da resposta deve ser `profiles.public_id` com fallback nulo

- **Decision**: Resolver `user_id` de saída via `profiles.public_id`; se não existir perfil correspondente, retornar `null` com `200`.
- **Rationale**: Clarificação explícita da spec. Evita falha da consulta por inconsistência legada e preserva usabilidade do endpoint.
- **Alternatives considered**: Falhar com `500` em inconsistência — rejeitado por reduzir resiliência.

## Decision 5: Sem mudança de UI nesta feature

- **Decision**: Escopo do plano fica no endpoint e contrato; consumo em frontend é posterior.
- **Rationale**: A função solicitada é exclusivamente API (`GET /api/employees/:id`).
- **Alternatives considered**: Implementar tela de detalhe no mesmo pacote — rejeitado por extrapolar escopo desta função.
