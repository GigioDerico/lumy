# Quickstart: Buscar Disponibilidade (029)

Cenários de integração para validação manual após implementação.

**Pré-requisitos**: funcionário com `public_id = 3` cadastrado no salão; serviço com UUID conhecido.

---

## Cenário 1 — Dia sem agendamentos (duração padrão 45min)

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25" \
  -H "Cookie: <session>"
```
**Esperado**: 200 com múltiplos slots de 45min entre 09h–18h SP (12h–21h UTC). Slot 17h15–18h00 SP presente; 17h30–18h15 ausente.

---

## Cenário 2 — Dia com agendamento existente

Funcionário com agendamento das 10h00 às 10h45 SP (13h00–13h45 UTC):

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25" \
  -H "Cookie: <session>"
```
**Esperado**: 200 sem slots que sobreponham 13h00–13h45 UTC (ex.: 09h00–09h45, 09h45–10h30 ausentes se sobrepostos).

---

## Cenário 3 — Com service_id (usa duração do serviço)

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25&service_id=uuid-do-servico" \
  -H "Cookie: <session>"
```
**Esperado**: 200 com slots de `service.duration_minutes` (ex.: 60min se serviço durar 60min).

---

## Cenário 4 — Com duration_minutes customizado

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25&duration_minutes=90" \
  -H "Cookie: <session>"
```
**Esperado**: 200 com slots de 90min. Último slot possível: 16h30–18h00 SP.

---

## Cenário 5 — service_id e duration_minutes (service_id tem prioridade)

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25&service_id=uuid&duration_minutes=120" \
  -H "Cookie: <session>"
```
**Esperado**: 200 com slots baseados na duração do serviço (não 120min).

---

## Cenário 6 — Agendamento cancelado não bloqueia slot

Com agendamento das 10h–10h45 status `Cancelado`:

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25" \
  -H "Cookie: <session>"
```
**Esperado**: Slots das 10h aparecem normalmente (agendamento cancelado ignorado).

---

## Cenário 7 — Dia cheio (todos slots ocupados)

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-26" \
  -H "Cookie: <session>"
```
**Esperado**: 200 com `"available_slots": [], "total_available": 0`.

---

## Cenário 8 — `employee_id` ausente

```bash
curl "http://localhost:3000/api/availability?date=2026-04-25" \
  -H "Cookie: <session>"
```
**Esperado**: 400 `{"error": "validation_error"}`.

---

## Cenário 9 — `date` ausente

```bash
curl "http://localhost:3000/api/availability?employee_id=3" \
  -H "Cookie: <session>"
```
**Esperado**: 400 `{"error": "validation_error"}`.

---

## Cenário 10 — `date` formato inválido

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=25-04-2026" \
  -H "Cookie: <session>"
```
**Esperado**: 400 `{"error": "validation_error"}`.

---

## Cenário 11 — Funcionário de outro salão

```bash
curl "http://localhost:3000/api/availability?employee_id=999&date=2026-04-25" \
  -H "Cookie: <session>"
```
**Esperado**: 404 `{"error": "not_found"}`.

---

## Cenário 12 — service_id inválido/inexistente

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25&service_id=uuid-invalido" \
  -H "Cookie: <session>"
```
**Esperado**: 404 `{"error": "service_not_found"}` ou 400 `validation_error` (UUID inválido).

---

## Cenário 13 — Sem autenticação

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25"
```
**Esperado**: 401 `{"error": "unauthorized"}`.

---

## Cenário 14 — duration_minutes=0

```bash
curl "http://localhost:3000/api/availability?employee_id=3&date=2026-04-25&duration_minutes=0" \
  -H "Cookie: <session>"
```
**Esperado**: 400 `{"error": "validation_error"}`.
