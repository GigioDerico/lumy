# Quickstart: Listar Comissões (Todos) (041)

Validação manual do endpoint `GET /api/finance/commissions-summary`.

## Pré-requisitos

- App rodando (`npm run dev`).
- Sessão autenticada de usuário com role `admin`.
- Dados de funcionários ativos no salão (com e sem serviços pagos).

---

## Cenário 1: Consulta sem filtros (equivalente a `all`)

```bash
curl "http://localhost:3000/api/finance/commissions-summary" \
  -H "Cookie: <session-cookie-admin>"
```

**Esperado**:
- HTTP `200`.
- `commissions` contém todos os funcionários ativos do salão.
- Funcionários sem movimento no período aparecem com valores zerados.

---

## Cenário 2: Consulta por `period=month`

```bash
curl "http://localhost:3000/api/finance/commissions-summary?period=month" \
  -H "Cookie: <session-cookie-admin>"
```

**Esperado**:
- HTTP `200`.
- `from` e `to` do mês corrente em `America/Sao_Paulo`.
- `total_pending = total_commissions`.

---

## Cenário 3: Consulta por intervalo explícito (`from/to`)

```bash
curl "http://localhost:3000/api/finance/commissions-summary?from=2026-04-01&to=2026-04-30&period=week" \
  -H "Cookie: <session-cookie-admin>"
```

**Esperado**:
- HTTP `200`.
- Intervalo efetivo usa `from/to` (ignora `period`).
- `advances` considera apenas `approved` com `paid_at` dentro do intervalo.

---

## Cenário 4: Regra de semana calendário

```bash
curl "http://localhost:3000/api/finance/commissions-summary?period=week" \
  -H "Cookie: <session-cookie-admin>"
```

**Esperado**:
- Semana atual de segunda a domingo.
- Em virada de mês, intervalo pode abranger dois meses.

---

## Cenário 5: Falhas de autorização

- Sem sessão: HTTP `401`.
- Usuário autenticado não-admin: HTTP `403`.

---

## Cenário 6: Validação de query params

- `from` sem `to`: HTTP `400`.
- `to` sem `from`: HTTP `400`.
- `period=year`: HTTP `400`.
- Data fora de `YYYY-MM-DD`: HTTP `400`.

---

## Checklist de consistência

1. Para cada item da lista:
   - `net_due = total_commission - advances`
2. Para totais globais:
   - `total_commissions = soma(total_commission de commissions)`
   - `total_paid = 0`
   - `total_pending = total_commissions`
