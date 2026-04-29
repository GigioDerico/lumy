# Research: Padrão de Popup de Detalhes e Edição nas Listas

**Branch**: `031-appointment-popup-edit` | **Date**: 2026-04-23

## Decision 1: Escopo de rollout

- **Decision**: Aplicar o padrão apenas em `clientes`, `funcionarios`, `services` e `agendamentos`.
- **Rationale**: Escopo foi explicitamente definido na clarificação e cobre apenas módulos que já possuem edição hoje.
- **Alternatives considered**: Estender para todas as listas do sistema nesta mesma entrega — rejeitado por ampliar risco e prazo sem validação incremental.

## Decision 2: Contrato de backend

- **Decision**: Reutilizar os endpoints de update já existentes por módulo sem criar novos contratos API.
- **Rationale**: A feature é de experiência e padronização de interação; regras de permissão e validação já estão implementadas no backend.
- **Alternatives considered**: Criar endpoint unificado de update genérico — rejeitado por alto acoplamento e impacto cross-feature.

## Decision 3: Estratégia de estado do popup

- **Decision**: Cada popup opera com dois modos (`view`, `edit`) e mantém snapshot + draft locais para controle de dirty state.
- **Rationale**: Permite cancelar sem persistir, confirmar descarte ao fechar e manter o usuário no mesmo contexto da lista.
- **Alternatives considered**: Navegar para tela separada de edição — rejeitado por quebrar requisito central da feature.

## Decision 4: Comportamento ao fechar com alterações não salvas

- **Decision**: Exibir confirmação de descarte para qualquer tentativa de fechamento (botão fechar, ESC, clique fora).
- **Rationale**: Requisito validado no clarify e evita perda silenciosa de edição.
- **Alternatives considered**: Fechar sem aviso — rejeitado por risco de perda de dados digitados.

## Decision 5: Permissão de edição na UI

- **Decision**: Exibir ação `Editar` desabilitada com mensagem quando o usuário não tiver permissão.
- **Rationale**: Mantém previsibilidade do padrão e comunica claramente por que a ação não está disponível.
- **Alternatives considered**: Ocultar totalmente a ação — rejeitado por reduzir clareza de capacidade do fluxo.

## Decision 6: Pós-salvamento

- **Decision**: Em sucesso de update, fechar popup e fazer refetch da lista do módulo.
- **Rationale**: Estratégia definida no clarify e já compatível com hooks React Query atuais.
- **Alternatives considered**: Atualização otimista local sem refetch — rejeitado para evitar divergência entre cliente e backend neste primeiro rollout.

## Decision 7: Reutilização de formulários por módulo

- **Decision**: Usar os mesmos campos e validações já editáveis em cada módulo, sem ampliar payload permitido.
- **Rationale**: Mantém consistência com regras atuais de negócio e reduz risco de regressão.
- **Alternatives considered**: Abrir novos campos no popup — rejeitado por estar fora de escopo e exigir novas validações de backend.
