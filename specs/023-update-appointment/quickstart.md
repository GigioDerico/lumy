# Quickstart: Atualizar Agendamento (023)

Cenários de integração para validação manual após implementação.

**Pré-requisitos**: migration 030 aplicada, agendamento de teste criado no salão.

---

## Cenário 1 — Atualizar status (admin)

```bash
curl -X PUT http://localhost:3000/api/appointments/{id} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"status": "Confirmado"}'
```
**Esperado**: 200 com `status: "Confirmado"`, demais campos inalterados, `updated_at` atualizado.

---

## Cenário 2 — Atualizar observações

```bash
curl -X PUT http://localhost:3000/api/appointments/{id} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"notes": "Cliente prefere atendimento rápido"}'
```
**Esperado**: 200 com `notes` atualizado; `start_time`, `end_time`, `status` inalterados.

---

## Cenário 3 — Atualizar horário sem conflito

```bash
curl -X PUT http://localhost:3000/api/appointments/{id} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"start_time": "2026-04-25T15:00:00Z"}'
```
**Esperado**: 200 com novo `start_time`, `end_time` recalculado (start + duration_minutes do serviço).

---

## Cenário 4 — Atualizar horário COM conflito

Com funcionário que tem agendamento das 15h às 15h45:

```bash
curl -X PUT http://localhost:3000/api/appointments/{id2} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"start_time": "2026-04-25T15:20:00Z"}'
```
**Esperado**: 409 `{"error": "appointment_conflict"}`.

---

## Cenário 5 — Trocar funcionário

```bash
curl -X PUT http://localhost:3000/api/appointments/{id} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"employee_id": "uuid-do-outro-funcionario"}'
```
**Esperado**: 200 com `employee_id` atualizado e `end_time` recalculado com duração do mesmo serviço.

---

## Cenário 6 — Agendamento finalizado: bloquear mudança de horário

```bash
# Agendamento com status "Finalizado"
curl -X PUT http://localhost:3000/api/appointments/{id-finalizado} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"start_time": "2026-04-25T16:00:00Z"}'
```
**Esperado**: 422 `{"error": "appointment_not_editable"}`.

---

## Cenário 7 — Agendamento finalizado: permitir mudança de notas

```bash
curl -X PUT http://localhost:3000/api/appointments/{id-finalizado} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"notes": "Atendimento concluído com sucesso"}'
```
**Esperado**: 200 com notas atualizadas.

---

## Cenário 8 — Profissional atualiza seu próprio status

Com sessão de usuário "professional":

```bash
curl -X PUT http://localhost:3000/api/appointments/{id-proprio} \
  -H "Cookie: <session-professional>" \
  -H "Content-Type: application/json" \
  -d '{"status": "Finalizado"}'
```
**Esperado**: 200.

---

## Cenário 9 — Profissional tenta mudar horário

```bash
curl -X PUT http://localhost:3000/api/appointments/{id-proprio} \
  -H "Cookie: <session-professional>" \
  -H "Content-Type: application/json" \
  -d '{"start_time": "2026-04-25T17:00:00Z"}'
```
**Esperado**: 403 `{"error": "forbidden_field"}`.

---

## Cenário 10 — Profissional tenta editar agendamento de outro

```bash
curl -X PUT http://localhost:3000/api/appointments/{id-de-outro} \
  -H "Cookie: <session-professional>" \
  -H "Content-Type: application/json" \
  -d '{"status": "Confirmado"}'
```
**Esperado**: 403 `{"error": "forbidden"}`.

---

## Cenário 11 — Body vazio

```bash
curl -X PUT http://localhost:3000/api/appointments/{id} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{}'
```
**Esperado**: 400 `{"error": "validation_error"}`.

---

## Cenário 12 — Agendamento de outro salão

```bash
curl -X PUT http://localhost:3000/api/appointments/{id-outro-salao} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"status": "Confirmado"}'
```
**Esperado**: 404 `{"error": "not_found"}`.

---

## Cenário 13 — Sem autenticação

```bash
curl -X PUT http://localhost:3000/api/appointments/{id} \
  -H "Content-Type: application/json" \
  -d '{"status": "Confirmado"}'
```
**Esperado**: 401 `{"error": "unauthorized"}`.

---

## Cenário 14 — `employee_id` inválido (não pertence ao salão)

```bash
curl -X PUT http://localhost:3000/api/appointments/{id} \
  -H "Cookie: <session>" \
  -H "Content-Type: application/json" \
  -d '{"employee_id": "uuid-invalido-ou-outro-salao"}'
```
**Esperado**: 422 `{"error": "employee_not_found"}`.
