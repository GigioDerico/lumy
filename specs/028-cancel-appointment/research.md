# Research: Cancelar Agendamento

**Branch**: `028-cancel-appointment` | **Date**: 2026-04-22

## Decision 1: Localização do endpoint PATCH

- **Decision**: Criar `app/api/appointments/[id]/cancel/route.ts` com `export async function PATCH()`.
- **Rationale**: Mantém semântica explícita de ação (`/:id/cancel`) e evita acoplamento com o endpoint de edição geral.
- **Alternatives considered**: Reaproveitar `PUT app/api/appointments/[id]/route.ts` para cancelar via payload — rejeitado por misturar contratos e regras de negócio distintas.

## Decision 2: Identificador usado na rota

- **Decision**: Tratar `:id` como `appointments.public_id` integer.
- **Rationale**: Padrão já adotado no módulo após função de confirmação e alinhado com a experiência de uso de IDs públicos.
- **Alternatives considered**: Usar UUID interno (`appointments.id`) — rejeitado por inconsistência com o padrão de endpoint por ID público.

## Decision 3: Comportamento para status já cancelado

- **Decision**: Manter operação idempotente: se já estiver `Cancelado`, retornar `200` com mesmo estado.
- **Rationale**: Evita erro desnecessário em reenvio/retry e simplifica integração com front-end.
- **Alternatives considered**: Retornar `422 invalid_status_transition` para `Cancelado` — rejeitado por gerar fricção sem ganho de segurança.

## Decision 4: Regra de autorização por perfil

- **Decision**: `admin` e `receptionist` cancelam qualquer agendamento do salão; `professional` cancela apenas os próprios agendamentos.
- **Rationale**: Reutiliza matriz de permissão já validada no módulo e preserva segurança operacional.
- **Alternatives considered**: Bloquear `professional` para cancelamento — rejeitado por limitar operação legítima do profissional.

## Decision 5: Política de transição de estado

- **Decision**: Não aplicar bloqueio por status nesta função; qualquer estado elegível por escopo pode transicionar para `Cancelado`.
- **Rationale**: A lógica de entrada da função é direta (buscar + cancelar) e não define exceções de estado.
- **Alternatives considered**: Bloquear `Finalizado` ou `Cancelado` com erro de regra — rejeitado por não estar no escopo funcional informado.

## Decision 6: Estratégia de atualização

- **Decision**: Fazer pré-busca do agendamento para distinguir `404`/`403`, seguida de update por `id` interno + `salon_id`.
- **Rationale**: Garante respostas corretas por tipo de erro sem abrir brecha de acesso cross-tenant.
- **Alternatives considered**: UPDATE direto por `public_id` sem pré-busca — rejeitado por dificultar diferenciação de erro.

## Decision 7: Escopo da feature

- **Decision**: Implementação backend-only (endpoint + tipos + documentação de contrato).
- **Rationale**: A função #28 define um endpoint API, sem requisito de interface nesta etapa.
- **Alternatives considered**: Incluir botão de cancelamento em telas nesta mesma feature — adiado para feature de UI.
