# Quickstart: Listar Serviços do Dia (034)

Cenários de integração para validação manual após implementação.

**Pré-requisitos**: funcionário com `public_id = 3` que lançou serviços hoje; admin autenticado; outro funcionário com `public_id = 7`.

---

## Cenário 1 — Profissional consulta os próprios serviços (com lançamentos)

```bash
curl "http://localhost:3000/api/staff/3/services-today" \
  -H "Cookie: <session-profissional-3>"
```
**Esperado**: 200 com lista de serviços lançados hoje, `total_services` e `total_value` corretos.

---

## Cenário 2 — Profissional sem lançamentos hoje

```bash
curl "http://localhost:3000/api/staff/3/services-today" \
  -H "Cookie: <session-profissional-3>"
```
(em um dia sem lançamentos)  
**Esperado**: 200 com `services: []`, `total_services: 0`, `total_value: 0.00`.

---

## Cenário 3 — Admin consulta serviços de qualquer funcionário

```bash
curl "http://localhost:3000/api/staff/3/services-today" \
  -H "Cookie: <session-admin>"
```
**Esperado**: 200 com os serviços do funcionário public_id=3.

---

## Cenário 4 — Receptionist consulta serviços de funcionário

```bash
curl "http://localhost:3000/api/staff/3/services-today" \
  -H "Cookie: <session-receptionist>"
```
**Esperado**: 200 com os serviços do funcionário.

---

## Cenário 5 — Profissional tenta ver serviços de outro

```bash
curl "http://localhost:3000/api/staff/7/services-today" \
  -H "Cookie: <session-profissional-3>"
```
**Esperado**: 403 `{"error":"forbidden"}`.

---

## Cenário 6 — Sem autenticação

```bash
curl "http://localhost:3000/api/staff/3/services-today"
```
**Esperado**: 401 `{"error":"unauthorized"}`.

---

## Cenário 7 — Funcionário de outro salão

```bash
curl "http://localhost:3000/api/staff/999/services-today" \
  -H "Cookie: <session>"
```
**Esperado**: 404 `{"error":"not_found"}`.

---

## Cenário 8 — ID inválido (zero)

```bash
curl "http://localhost:3000/api/staff/0/services-today" \
  -H "Cookie: <session>"
```
**Esperado**: 400 `{"error":"validation_error"}`.

---

## Cenário 9 — ID não numérico

```bash
curl "http://localhost:3000/api/staff/abc/services-today" \
  -H "Cookie: <session>"
```
**Esperado**: 400 `{"error":"validation_error"}`.

---

## Cenário 10 — Verificar total_value (múltiplos serviços)

Lançar 2 serviços hoje: R$ 100,00 e R$ 80,00. Consultar:

```bash
curl "http://localhost:3000/api/staff/3/services-today" \
  -H "Cookie: <session>"
```
**Esperado**: `total_value: 180.00`, `total_services: 2`.

---

## Cenário 11 — Serviço excluído não aparece

Lançar um serviço e depois excluí-lo (soft delete). Consultar:

**Esperado**: item excluído não aparece na lista; `total_value` não inclui o valor.

---

## Cenário 12 — Ordenação por created_at ASC

Com múltiplos lançamentos em horas diferentes, verificar que o mais antigo aparece primeiro na lista.

**Esperado**: `services[0].created_at < services[1].created_at`.
