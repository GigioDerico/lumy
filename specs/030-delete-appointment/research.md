# Research: Deletar Agendamento

**Branch**: `030-delete-appointment` | **Date**: 2026-04-23

## Decision 1: Localização da implementação DELETE

- **Decision**: Implementar o método `DELETE` em `app/api/appointments/[id]/route.ts`.
- **Rationale**: A rota de recurso por ID já existe e concentra operações sobre agendamento específico.
- **Alternatives considered**: Criar `app/api/appointments/[id]/delete/route.ts` — rejeitado por redundância de rota e desvio de padrão REST.

## Decision 2: Estratégia de deleção

- **Decision**: Usar soft delete com atualização de `deleted_at`, sem remoção física.
- **Rationale**: Mantém histórico e preserva consistência com padrão de entidades já adotado no projeto.
- **Alternatives considered**: DELETE físico do registro — rejeitado por risco de perda de histórico e impacto em rastreabilidade.

## Decision 3: Regras de autorização

- **Decision**: Permitir deleção apenas para role `admin`.
- **Rationale**: Requisito funcional explícito da função #30.
- **Alternatives considered**: Permitir `receptionist` — rejeitado por violar escopo definido.

## Decision 4: Escopo multi-tenant

- **Decision**: Aplicar filtro obrigatório por `salon_id` no update de soft delete.
- **Rationale**: Garante isolamento de dados entre salões e evita acesso cross-tenant.
- **Alternatives considered**: Filtrar apenas por `id` — rejeitado por risco de violação de tenant.

## Decision 5: Semântica de erro para registro ausente

- **Decision**: Retornar `404 not_found` quando o agendamento não existir, já estiver deletado ou estiver fora do escopo.
- **Rationale**: Contrato claro e consistente com endpoints existentes.
- **Alternatives considered**: Retornar `200` idempotente em ausência — rejeitado para manter diagnóstico explícito de recurso inexistente.

## Decision 6: Payload de sucesso

- **Decision**: Retornar `200` com `{ "message": "Agendamento deletado com sucesso" }`.
- **Rationale**: Alinhamento direto com a definição da função no input do usuário.
- **Alternatives considered**: Retornar objeto completo do agendamento deletado — rejeitado por não ser requisito e aumentar superfície de resposta.
