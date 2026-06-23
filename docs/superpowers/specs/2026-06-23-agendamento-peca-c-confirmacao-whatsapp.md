# Design — Confirmação da solicitação + WhatsApp ao cliente · Peça C

**Data:** 2026-06-23
**Branch:** `agendamento`
**Depende de:** Peça A (cria `Pendente`), Peça B (notificação/sino)

## Objetivo
O salão confirma (ou recusa) uma solicitação de agendamento e, ao confirmar,
dispara uma mensagem de WhatsApp pré-preenchida para o cliente com os dados do
agendamento.

## Decisões (brainstorming)
| Tema | Decisão |
|------|---------|
| Onde confirmar + WhatsApp | Ambos: no dropdown do sino E no detalhe do agendamento (agenda) |
| Conteúdo da mensagem | Completa: salão, serviço, profissional, data, hora (início–fim) e valor |

## Arquitetura
- **Confirmar/Recusar** reutilizam as rotas existentes
  `PATCH /api/appointments/[id]/confirm` e `.../cancel` (param = `public_id`).
  Novos hooks `useConfirmAppointment` / `useCancelAppointment` invalidam
  `["appointments"]`, `["appointments","pending"]` e `["availability"]`.
- **WhatsApp** é client-side: `buildBookingWhatsappUrl` (lib pura, testada) monta
  `https://wa.me/55<num>?text=<msg>` com a mensagem completa; abre em nova aba
  (o salão envia manualmente). Não há integração de API de WhatsApp.
- **Nome do salão** chega via `SalonProvider` (context, em
  `app/(dashboard)/layout.tsx`) → `useSalon()`, evitando threading por props nas
  duas superfícies.

## Mudanças de dados/contratos
- `appointments.public_id` passa a ser exposto nas respostas de
  `/api/appointments` (lista), `/today` e `/calendar` (e nos tipos
  `AppointmentListItem` e `Appointment`), pois confirm/cancel usam `public_id`.
- **Fix de preço (Peça A):** `services.price` é armazenado em centavos; o
  `public_get_salon` passou a retornar em reais (÷100), corrigindo a exibição
  "R$ 15000" → "R$ 150" na página pública. Migration
  `20260623164257_public_salon_price_reais.sql`.

## UI
- **NotificationBell:** cada solicitação pendente ganha "Confirmar" e "Recusar".
  Ao confirmar, o item migra para uma seção local "confirmados" com o botão
  "Enviar WhatsApp" (necessário porque o item sai da query de pendentes). Mensagem
  montada a partir dos dados do item + nome do salão.
- **AppointmentDetailsContent (agenda):** em modo de visualização, quando
  `Pendente` mostra "Confirmar solicitação"/"Recusar"; quando `Confirmado` e há
  telefone, mostra "Enviar confirmação no WhatsApp". A edição de status existente
  continua funcionando.

## Segurança
- Confirm/cancel já validam auth + role (admin/recepção/profissional) e escopo de
  salão no servidor. O WhatsApp não expõe dados além do próprio agendamento do
  cliente. Sino restrito a admin/recepção (Peça B).

## Verificação manual pendente
Logar como admin/recepção; confirmar uma solicitação pelo sino e pelo detalhe;
clicar "Enviar WhatsApp" e checar a mensagem pré-preenchida (salão, serviço,
profissional, data, hora início–fim, valor). Recusar deve cancelar e remover da
lista de pendentes.
