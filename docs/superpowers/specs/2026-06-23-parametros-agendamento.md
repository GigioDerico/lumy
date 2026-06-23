# Design — Parâmetros de agendamento (dias/horários por salão)

**Data:** 2026-06-23
**Branch:** `agendamento`
**Resolve:** follow-up do horário fixo (09–18 / 7 dias) das Peças A–C.

## Decisões (brainstorming)
| Tema | Decisão |
|------|---------|
| Local | Página admin `/agendamento` ("Parâmetros de agendamento"), grupo adminNavItems, só admin |
| Horário por dia | Até 2 blocos por dia (suporta pausa de almoço) + aberto/fechado |
| Antecedência | Configurável (dias à frente), default 60 |

## Dados
- `salon_business_hours(salon_id, weekday 0–6, is_open, block1_start/end, block2_start/end)` — 1 linha/dia.
- `salon_booking_settings(salon_id pk, max_advance_days int default 60)`.
- RLS habilitada (0 policies); acesso só via service_role (actions) e RPCs security definer.
- Seed dos salões existentes: Seg–Sáb 09–18, Dom fechado, horizonte 60.
- Helper `_salon_day_blocks(salon, weekday)`: retorna blocos (em minutos) do dia, com
  fallback Seg–Sáb 09–18 quando o salão não tem nenhuma config.

## RPCs (reescritas)
- `public_get_day_schedule`: itera os blocos do dia (não mais 09–18 fixo); domingo/fechado → vazio.
- `public_create_booking`: valida início dentro de um bloco aberto (serviço cabe no bloco) +
  horizonte = `max_advance_days` configurado.
- `public_get_salon`: passa a retornar `booking { max_advance_days, open_weekdays }`.

## App
- **Feature `features/booking-settings/`**: `getBookingConfig`/`saveBookingConfig` (server actions,
  auth admin, upsert), schema zod (valida blocos), form `BookingSettingsForm` (7 dias + antecedência).
- **Página** `app/(dashboard)/agendamento/page.tsx` (admin) + item de nav `CalendarClock`.
- **UI pública** (`step-professional-datetime`): seletor de dias gera apenas dias abertos
  (`open_weekdays`) dentro do horizonte; timeline usa os blocos (vêm do servidor).

## Verificação
- DB: `open_weekdays [1–6]`, domingo 0 rows, segunda 18 rows; booking no get_salon. ✓
- Smoke: salon retorna booking; `/agendar` 200; `/agendamento` redireciona sem auth (307). ✓
- tsc + lint limpos.

## Verificação manual pendente
Logar admin → `/agendamento` → fechar um dia / ajustar horário / pausa de almoço / antecedência →
salvar → abrir link público e conferir que o seletor de dias e os horários respeitam.
