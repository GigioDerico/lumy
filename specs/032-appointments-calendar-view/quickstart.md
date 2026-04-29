# Quickstart: Visualização de Agenda em Lista e Calendário

**Feature**: 032-appointments-calendar-view | **Date**: 2026-04-23

## Pré-requisitos

1. Aplicação rodando localmente (`npm run dev`).
2. Usuário autenticado com acesso ao módulo de agenda.
3. Base com agendamentos em dias diferentes (incluindo status cancelado).

## Cenários de Validação

### 1) Alternância de modo Lista/Calendário

Passos:
1. Acesse `/agenda`.
2. Troque de `Lista` para `Calendário`.
3. Retorne para `Lista`.

Esperado:
- Troca ocorre sem reload da página.
- Mesmo contexto de período/filtros permanece coerente entre os modos.

### 2) Visualização Mês/Semana/Dia

Passos:
1. No modo calendário, selecione `Mês`, depois `Semana`, depois `Dia`.
2. Navegue `Anterior`, `Hoje`, `Próximo` em cada granularidade.

Esperado:
- Cada granularidade renderiza o intervalo correto.
- Semana inicia na segunda-feira.

### 3) Persistência de preferência de visualização

Passos:
1. Deixe a tela em `Calendário > Dia`.
2. Recarregue a página.

Esperado:
- Reabre no último modo escolhido.
- No primeiro acesso (sem preferência salva), o calendário inicia em `Semana`.

### 4) Status e consistência com lista

Passos:
1. Selecione período que contenha `Confirmado`, `Pendente`, `Finalizado` e `Cancelado`.
2. Compare lista e calendário para o mesmo intervalo.

Esperado:
- Todos os agendamentos não deletados aparecem nos dois modos.
- Cancelados permanecem visíveis no calendário.
- Status com diferenciação visual clara.

### 5) Abrir detalhes/edição a partir do calendário

Passos:
1. Clique em um agendamento no calendário.
2. Verifique abertura do popup de detalhes.
3. Faça uma edição permitida e salve.

Esperado:
- Popup reaproveita o fluxo já existente da lista.
- Após salvar, UI reflete mudança sem inconsistência.

### 6) Clique em célula vazia

Passos:
1. No calendário, clique em horário/dia sem agendamento.

Esperado:
- Não abre fluxo de criação de agendamento nesta feature.

### 7) Timezone fixo da operação

Passos:
1. Simule browser em timezone diferente do Brasil.
2. Reabra `/agenda` em calendário.

Esperado:
- Datas/horários continuam coerentes com `America/Sao_Paulo`.
- Não ocorre deslocamento visual de dia/hora dos agendamentos.

### 8) Falhas de API

Passos:
1. Simule erro no endpoint `/api/appointments/calendar`.
2. Abra calendário.

Esperado:
- Estado de erro visível com opção de tentar novamente.
- Sem travamento da tela de agenda.
