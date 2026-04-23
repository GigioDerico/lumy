# Data Model: Visualização de Agenda em Lista e Calendário

**Feature**: 032-appointments-calendar-view | **Date**: 2026-04-23

## Entidades de UI

### AppointmentsViewState

Controla o estado global da tela de agenda para alternância de visualização.

| Campo | Tipo | Descrição |
|---|---|---|
| `viewMode` | `"list" \| "calendar"` | Modo atual da tela |
| `calendarView` | `"month" \| "week" \| "day"` | Granularidade do calendário |
| `focusDate` | `string` (`YYYY-MM-DD`) | Data base para cálculo do período em foco |
| `statusFilter` | `AppointmentStatus \| ""` | Filtro de status aplicado |
| `selectedAppointmentId` | `string \| null` | Agendamento ativo para popup de detalhes |

### CalendarRange

Representa o intervalo temporal enviado ao backend para busca do calendário.

| Campo | Tipo | Descrição |
|---|---|---|
| `range_start` | `string` (`YYYY-MM-DD`) | Primeiro dia do intervalo em `America/Sao_Paulo` |
| `range_end` | `string` (`YYYY-MM-DD`) | Último dia do intervalo em `America/Sao_Paulo` |
| `timezone` | literal `"America/Sao_Paulo"` | Timezone fixo da operação |

### CalendarAppointmentItem

Item de agendamento exibido no calendário; deriva do domínio já existente.

| Campo | Tipo | Descrição |
|---|---|---|
| `id` | `string` | Identificador do agendamento |
| `start_time` | `string` (ISO UTC) | Início no banco |
| `end_time` | `string` (ISO UTC) | Fim no banco |
| `status` | `AppointmentStatus` | Status operacional |
| `customer` | `{ id, name, phone }` | Dados do cliente |
| `service` | `{ id, name, duration_minutes, price }` | Dados do serviço |
| `employee` | `{ id, name }` | Profissional responsável |
| `notes` | `string \| null` | Observações |

### CalendarResponse

Resposta da API dedicada de calendário.

| Campo | Tipo | Descrição |
|---|---|---|
| `range_start` | `string` | Início do intervalo retornado |
| `range_end` | `string` | Fim do intervalo retornado |
| `total` | `number` | Quantidade de agendamentos não deletados encontrados |
| `appointments` | `CalendarAppointmentItem[]` | Lista de agendamentos do intervalo |

## Regras de Estado e Comportamento

1. `viewMode=list` usa contrato paginado atual (`useAppointments`).
2. `viewMode=calendar` usa intervalo calculado por `focusDate + calendarView`.
3. Primeiro acesso ao calendário usa `calendarView=week`.
4. Reabertura da tela restaura última preferência de `viewMode` e `calendarView` salva no client.
5. Navegação `anterior/hoje/próximo` atualiza `focusDate` e refaz query de calendário.
6. Clique em item do calendário abre fluxo padrão de detalhes/edição do agendamento.
7. Clique em célula vazia não cria agendamento nesta feature.

## Regras de Validação

- `range_start` e `range_end` obrigatórios na API de calendário e com formato `YYYY-MM-DD`.
- `range_end` não pode ser anterior a `range_start`.
- Apenas usuários autenticados com roles permitidas (`admin`, `receptionist`, `professional`) podem consumir a agenda.
- Para role `professional`, filtro de funcionário é sempre forçado ao próprio colaborador.

## Dependências de Dados

- Sem migration nova.
- Tabelas consultadas: `appointments`, `customers`, `services`, `employees`, `profiles`.
- Filtro obrigatório de isolamento: `appointments.salon_id = profile.salon_id` e `appointments.deleted_at IS NULL`.
