# Research: Confirmar Agendamento

**Branch**: `024-confirm-appointment` | **Date**: 2026-04-22

## Decision 1: Localização do endpoint PATCH

- **Decision**: Criar `app/api/appointments/[id]/confirm/route.ts` com `export async function PATCH()`.
- **Rationale**: Segue padrão REST do recurso de ação (`/:id/confirm`) sem acoplar à rota de update geral.
- **Alternatives considered**: Implementar em `app/api/appointments/[id]/route.ts` reaproveitando PUT — rejeitado por misturar responsabilidades e contratos diferentes.

## Decision 2: Identificador público do agendamento

- **Decision**: Tratar `:id` como `public_id` inteiro do agendamento.
- **Rationale**: Definido na clarificação da spec (#24). Para suportar isso na base atual, criar migration para adicionar `public_id` em `appointments`.
- **Alternatives considered**: UUID interno (`appointments.id`) — rejeitado pela clarificação aprovada.

## Decision 3: Contrato de transição de estado inválida

- **Decision**: Se status atual for `Confirmado` ou `Finalizado`, retornar `422` com `error: "invalid_status_transition"`.
- **Rationale**: Clarificação da spec; separa erro de regra de negócio de erro de validação.
- **Alternatives considered**: `409` ou `400` — rejeitados na clarificação.

## Decision 4: Regra de status `Cancelado`

- **Decision**: `Cancelado` é elegível para confirmação e pode voltar para `Confirmado`.
- **Rationale**: Regra explicitamente aprovada na clarificação.
- **Alternatives considered**: Bloquear `Cancelado` com `422` — rejeitado.

## Decision 5: Autorização por perfil

- **Decision**: `admin` e `receptionist` confirmam qualquer agendamento do salão; `professional` confirma apenas os próprios agendamentos.
- **Rationale**: Balanceia operação da recepção com restrição de segurança para profissional.
- **Alternatives considered**: Bloquear profissional completamente — rejeitado na clarificação.

## Decision 6: Estratégia de atualização e concorrência

- **Decision**: Fazer pré-busca do agendamento + checagem de estado + update, sempre com escopo `salon_id`.
- **Rationale**: Permite responder corretamente `404` vs `422` e manter semântica previsível em concorrência.
- **Alternatives considered**: Apenas UPDATE direto sem pré-busca — não diferencia motivo de falha com clareza.

## Decision 7: Escopo da feature

- **Decision**: Implementação backend-only (migration + endpoint + tipos de contrato).
- **Rationale**: Função #27 é endpoint API e não exige UI obrigatória.
- **Alternatives considered**: Incluir botão de confirmação em telas — adiado para feature de interface.
