# Design — Notificação ao salão de novas solicitações · Peça B

**Data:** 2026-06-23
**Branch:** `agendamento`
**Depende de:** Peça A (agendamento público cria appointment `Pendente`)

## Objetivo
Admin e recepção do salão são notificados, em tempo real, de novas solicitações
de agendamento (status `Pendente`) feitas pelo cliente na página pública.

## Decisões (brainstorming)
| Tema | Decisão |
|------|---------|
| Surface | Sino (Bell) no header com badge de contagem + dropdown listando as solicitações |
| Realtime | Toast "Nova solicitação de agendamento" + badge atualiza (sem som) |
| Quem vê | Admin + Recepção (profissional não) |
| Persistência | Sem tabela nova — a fila é o conjunto de appointments `Pendente` |

## Arquitetura
- **Sem tabela de notificações.** As solicitações pendentes (`appointments.status =
  'Pendente'`) são a própria fila; o badge mostra a contagem e some quando o salão
  confirma/cancela (Peça C).
- **Realtime reaproveitado.** O projeto já usa Supabase Realtime
  (`useRealtimeSubscription`, `RealtimeSubscriber`). Para o browser autenticado
  receber mudanças de `appointments`, a tabela precisava de:
  1. policy RLS `SELECT` para `authenticated` escopada ao salão (espelha
     `cashier_tickets_select_by_salon`);
  2. inclusão em `publication supabase_realtime`.
  Migration: `20260623154734_appointments_realtime.sql`.
- **Leitura.** O sino reusa `GET /api/appointments?status=Pendente` (já existente,
  auth admin/recepção/profissional). Escrita continua via service_role.

## Componentes
- `features/appointments/hooks/use-pending-requests.ts` — React Query
  (`["appointments","pending"]`) busca a lista/contagem de pendentes.
- `features/appointments/components/notification-bell.tsx` — sino com badge +
  dropdown (cliente · serviço · profissional · data/hora) + link "Ver na agenda".
  Mantém uma subscription Realtime própria em `appointments` (filtro
  `salon_id=eq.<salonId>`): em `INSERT` com status `Pendente` dispara toast e
  invalida; em qualquer mudança invalida a query (contagem cai ao confirmar/cancelar).
- `components/lumy/dashboard-shell.tsx` — substitui o `Bell` estático pelo
  `NotificationBell`, renderizado apenas para `admin`/`receptionist`; recebe
  `salonId` via `app/(dashboard)/layout.tsx`.

## Segurança
- Policy de `appointments` é **somente SELECT** para `authenticated`, escopada por
  salão + perfil ativo. Escrita pública continua só via RPCs `security definer`
  (Peça A) e escrita interna via service_role.
- O sino só aparece para admin/recepção.

## Fora de escopo (vai para Peça C)
- Confirmar/cancelar a solicitação a partir do salão.
- Botão WhatsApp→cliente ao confirmar.

## Verificação manual pendente
Realtime/badge exigem sessão. Testar: logar como admin, abrir o link público em
outra aba, enviar uma solicitação → o sino deve incrementar o badge e exibir o
toast; confirmar/cancelar na agenda deve decrementar.
