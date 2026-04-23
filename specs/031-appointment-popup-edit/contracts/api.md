# Contracts: Popup de Detalhes/Edição (Reuso de APIs Existentes)

**Feature**: 031-appointment-popup-edit | **Date**: 2026-04-23

## Escopo de Contrato

Esta feature não introduz novos endpoints. O popup em cada lista reutiliza os contratos de atualização já existentes para persistir edição.

## Endpoints usados no salvar por módulo

### 1) Clientes

- **Endpoint**: `PUT /api/customers/:id`
- **ID**: `uuid`
- **Campos editáveis no popup**: mesmos já usados no fluxo atual (`name`, `email`, `phone`, `preferences`)
- **Sucesso**: `200` com cliente atualizado
- **Erros esperados**: `400 validation_error`, `401 unauthorized`, `403 forbidden`, `404 not_found`, `409 duplicate_email`, `500 internal_error`

### 2) Funcionários

- **Endpoint**: `PUT /api/employees/:id`
- **ID**: `public_id` numérico
- **Campos editáveis no popup**: mesmos já usados no fluxo atual (`name`, `email`, `phone`)
- **Sucesso**: `200` com funcionário atualizado
- **Erros esperados**: `400 validation_error`, `401 unauthorized`, `403 forbidden`, `404 not_found`, `409 duplicate_email`, `500 internal_error`

### 3) Serviços

- **Endpoint**: `PUT /api/services/:id`
- **ID**: `public_id` numérico
- **Campos editáveis no popup**: mesmos já usados no fluxo atual (`price`, `commission_rate`, `active`)
- **Sucesso**: `200` com serviço atualizado
- **Erros esperados**: `400 validation_error`, `401 unauthorized`, `403 forbidden`, `404 not_found`, `409 duplicate_name`, `500 internal_error`

### 4) Agendamentos

- **Endpoint**: `PUT /api/appointments/:id`
- **ID**: `uuid`
- **Campos editáveis no popup**: mesmos já usados no fluxo atual (status/notas e demais campos permitidos por role)
- **Sucesso**: `200` com agendamento atualizado
- **Erros esperados**: `400 validation_error`, `401 unauthorized`, `403 forbidden`, `404 not_found`, `409 appointment_conflict`, `422 appointment_not_editable/employee_not_found`, `500 internal_error`

## Contrato de interação de UI (obrigatório na feature)

1. Clique na linha abre popup em modo leitura.
2. Botão `Editar`:
   - habilitado quando `canEdit=true`;
   - desabilitado + mensagem quando `canEdit=false`.
3. `Salvar` executa mutação do módulo.
4. Em sucesso: fechar popup + refetch da lista do módulo.
5. Em erro: manter popup aberto com feedback.
6. `Cancelar` descarta rascunho sem persistir.
7. Fechar com alterações não salvas exige confirmação de descarte.
