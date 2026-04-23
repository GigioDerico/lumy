# Research: Visualização de Agenda em Lista e Calendário

**Branch**: `032-appointments-calendar-view` | **Date**: 2026-04-23

## Decision 1: Estratégia de API para calendário

- **Decision**: Criar endpoint dedicado `GET /api/appointments/calendar` com filtro por intervalo (`range_start`, `range_end`), mantendo `GET /api/appointments` como contrato paginado da lista.
- **Rationale**: Evita regressão em consumidores da listagem atual e reduz complexidade condicional no handler existente.
- **Alternatives considered**:
  - Estender `GET /api/appointments` para suportar range e paginação dinâmica no mesmo contrato — rejeitado por risco de quebrar comportamento atual.
  - Fazer múltiplas chamadas por dia usando endpoint atual — rejeitado por custo de rede e complexidade de sincronização para visão mês/semana.

## Decision 2: Timezone de exibição e cálculo

- **Decision**: Usar timezone fixo da operação `America/Sao_Paulo` para cálculo de limites de período e formatação de data/hora na UI.
- **Rationale**: Clarificação explícita da feature; elimina inconsistência entre dispositivos em fusos diferentes.
- **Alternatives considered**:
  - Timezone local do dispositivo — rejeitado por gerar divergência operacional entre usuários.
  - Timezone configurável por usuário — rejeitado por aumento de escopo.

## Decision 3: Início da semana e granularidade padrão

- **Decision**: Semana inicia na segunda-feira; calendário abre na última granularidade usada, com fallback `Semana` no primeiro acesso.
- **Rationale**: Define previsibilidade de navegação e respeita decisões tomadas no clarify.
- **Alternatives considered**:
  - Início no domingo — rejeitado por não aderir à decisão de negócio.
  - Sempre abrir em visão fixa — rejeitado por pior experiência para uso recorrente.

## Decision 4: Estado de visualização no cliente

- **Decision**: Persistir modo (`list|calendar`) e granularidade (`month|week|day`) em armazenamento local do navegador.
- **Rationale**: Permite restaurar rapidamente o último contexto sem alterar backend/perfil do usuário.
- **Alternatives considered**:
  - Persistir apenas em estado volátil (React state) — rejeitado por perder preferência no refresh.
  - Persistir em banco por usuário — rejeitado por exigir novo contrato de escrita fora do escopo.

## Decision 5: Escopo funcional do calendário

- **Decision**: Calendário é somente para visualização, navegação e abertura de detalhes/edição de agendamento existente.
- **Rationale**: Mantém aderência ao escopo clarificado e evita introduzir fluxo de criação fora da feature.
- **Alternatives considered**:
  - Criar agendamento por clique em célula vazia — rejeitado por decisão explícita de escopo.

## Decision 6: Regra de visibilidade de status

- **Decision**: Exibir todos os agendamentos não deletados no calendário, incluindo `Cancelado`, com diferenciação visual por status.
- **Rationale**: Mantém consistência com decisão funcional da especificação e melhora rastreabilidade operacional.
- **Alternatives considered**:
  - Ocultar cancelados por padrão — rejeitado por potencial discrepância entre lista e calendário.

## Decision 7: Reuso do fluxo de detalhes/edição

- **Decision**: Reutilizar o mesmo popup de detalhes/edição já presente na lista de agendamentos para itens clicados no calendário.
- **Rationale**: Reduz retrabalho, mantém consistência de UX e diminui risco de divergência de regras de edição.
- **Alternatives considered**:
  - Criar modal específico do calendário — rejeitado por duplicação de lógica.
