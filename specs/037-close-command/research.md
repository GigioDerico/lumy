# Research: Fechar Comanda (037)

## Decisão 1: Atomicidade — função Postgres vs encadear chamadas Supabase JS

**Decision**: Criar função PL/pgSQL `public.close_cashier_ticket(p_ticket_id uuid, p_user_id uuid, p_payments jsonb)` chamada via `supabase.rpc('close_cashier_ticket', ...)` dentro do Route Handler.

**Rationale**:
- FR-006 exige que os 4 efeitos (UPDATE comanda, INSERT comissões, INSERT pagamentos, INSERT auditoria) aconteçam em uma única transação.
- SC-004 exige 0% de estados parciais em caso de falha.
- A Supabase JS não expõe transações; cada `.insert()`/`.update()` vira um statement autônomo. Qualquer falha no meio deixaria estado inconsistente (ex.: comanda fechada sem registros de pagamento).
- Uma função PL/pgSQL roda naturalmente em transação — qualquer `RAISE EXCEPTION` faz rollback de tudo.
- A função centraliza a lógica financeira, facilitando auditoria e testes SQL.

**Alternatives considered**:
- Encadear chamadas Supabase JS com try/catch e compensação manual — rejeitado; não é atomicidade real, vulnerável a race conditions e falhas parciais.
- Edge Function do Supabase — rejeitado; adiciona deploy/runtime novo sem ganho sobre RPC.

---

## Decisão 2: Assinatura da função Postgres

**Decision**: Assinatura `close_cashier_ticket(p_ticket_id uuid, p_salon_id uuid, p_user_id uuid, p_payments jsonb) RETURNS jsonb`.

Saída (`jsonb`):
```json
{
  "status": "ok" | "not_found" | "already_closed" | "invalid_amount" | "amount_mismatch",
  "data": { /* resposta completa quando status=ok */ }
}
```

**Rationale**:
- `p_salon_id` explícito garante isolamento multi-tenant no lado SQL (defense-in-depth, além da RLS).
- `p_user_id` alimenta `payment_records.recorded_by` e `financial_audit_log.user_id`.
- `p_payments` em `jsonb` permite split payment sem alterar assinatura.
- Retornar `status` como discriminador evita `RAISE EXCEPTION` para casos de negócio (404/409/422), deixando exceções para falhas reais de banco.
- `data` já vem pré-formatado com valores em reais (decimal) e `closed_at` em ISO — o Route Handler apenas repassa.

**Alternatives considered**:
- Retornar apenas colunas tabulares — rejeitado; o formato de resposta inclui `payments[]` e `receipt` aninhados.
- `RAISE EXCEPTION` para 404/409/422 — rejeitado; erros de negócio deveriam ser controláveis sem stack trace.

---

## Decisão 3: Arredondamento de comissão em SQL

**Decision**: Usar `ROUND((price::numeric * commission_rate / 100.0))::integer` para cada item dentro da função. O `ROUND` padrão do Postgres em valores `numeric` é half-up (arredonda `0.5` → `1`), alinhado com o decidido em spec (Clarifications Q1).

**Rationale**:
- Postgres `ROUND(numeric, 0)` faz half-up natural — não requer função custom.
- Manter o cálculo em SQL evita descompasso entre centavos do banco e float do JS (que teria erro de ponto flutuante em `35.50 / 100`).
- A multiplicação `price * commission_rate` antes do `/100.0` preserva precisão — `commission_rate` já é `numeric(5,2)`.

**Alternatives considered**:
- Calcular no JS e mandar via array para a função — rejeitado; mais round-trips, mais vetores de erro.
- Banker's rounding via `ROUND(x::numeric, 0)` (não é banker's no PG — é half-up) — já é o padrão, consistente com a decisão.

---

## Decisão 4: Schema das novas tabelas

**Decision**: Criar em `033_create_commissions_and_payments.sql`:

```sql
CREATE TABLE public.employee_commissions (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id                   uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  employee_id                uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  cashier_ticket_id          uuid NOT NULL REFERENCES public.cashier_tickets(id) ON DELETE CASCADE,
  cashier_ticket_item_id     uuid NOT NULL REFERENCES public.cashier_ticket_items(id) ON DELETE CASCADE,
  amount                     integer NOT NULL CHECK (amount >= 0), -- centavos
  commission_rate_snapshot   numeric(5,2) NOT NULL,
  created_at                 timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.payment_records (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id          uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  cashier_ticket_id uuid NOT NULL REFERENCES public.cashier_tickets(id) ON DELETE CASCADE,
  payment_method    text NOT NULL CHECK (payment_method IN ('Dinheiro', 'PIX', 'Cartão')),
  amount            integer NOT NULL CHECK (amount > 0), -- centavos
  paid_at           timestamptz NOT NULL DEFAULT now(),
  recorded_by       uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);
```

Com RLS, índices por `salon_id` e por `cashier_ticket_id`.

**Rationale**:
- `cashier_ticket_id` em `employee_commissions` (além do `cashier_ticket_item_id`) facilita agregações por comanda sem JOIN extra.
- `commission_rate_snapshot` persiste o percentual aplicado (decisão da spec de usar o valor atual do serviço, mesmo se soft-deletado) — garante que alterações futuras no catálogo não distorcem relatórios históricos.
- `CHECK (payment_method IN ...)` reforça a validação Zod no nível do banco.
- `ON DELETE CASCADE` em `cashier_ticket_id` mantém consistência se a comanda for hard-deletada (raro, mas defesa em profundidade).

**Alternatives considered**:
- Não persistir `commission_rate_snapshot` — rejeitado; relatórios históricos ficariam instáveis.
- `employee_id` ON DELETE CASCADE — rejeitado; deletar profissional não deve apagar comissões já pagas (usar RESTRICT força soft-delete).

---

## Decisão 5: RLS nas tabelas novas

**Decision**: Policies estilo "usuário do salão lê/grava seus registros":

```sql
-- employee_commissions
CREATE POLICY employee_commissions_select ON public.employee_commissions
  FOR SELECT USING (salon_id IN (SELECT salon_id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY employee_commissions_insert ON public.employee_commissions
  FOR INSERT WITH CHECK (salon_id IN (SELECT salon_id FROM public.profiles WHERE user_id = auth.uid()));

-- payment_records (mesmo padrão)
```

Mutações reais acontecem via `service_role` dentro da função (bypass de RLS), mas as policies protegem leituras futuras vindas do cliente autenticado.

**Rationale**: Padrão usado em `appointments`, `cashier_tickets` e `customers` no projeto. Consistência + defesa em profundidade.

**Alternatives considered**: Não criar policies (tabela apenas acessada via service_role) — rejeitado; leituras futuras (ex.: relatório de comissões) precisam de policies prontas.

---

## Decisão 6: Contrato de request/response

**Decision**:

Request body:
```json
{
  "payments": [
    { "method": "PIX", "amount": 300.00 },
    { "method": "Dinheiro", "amount": 240.00 }
  ]
}
```

Response 200:
```json
{
  "id": "uuid",
  "customer_id": "uuid|null",
  "total_amount": 540.00,
  "payments": [
    { "method": "PIX", "amount": 300.00 },
    { "method": "Dinheiro", "amount": 240.00 }
  ],
  "is_paid": true,
  "closed_at": "2026-04-24T13:45:00.000Z",
  "receipt": {
    "number": "<ticket-id>",
    "total": 540.00,
    "items": 3,
    "timestamp": "2026-04-24T13:45:00.000Z",
    "payments": [ /* mesmo array */ ]
  }
}
```

**Rationale**:
- A descrição original traz `id: 28191` numérico, mas o schema real usa UUID (migração 007 linha 6: `id uuid PRIMARY KEY`). Ajuste para UUID string.
- `payments[]` substitui o campo único `payment_method` da descrição original — consequência da decisão de split payment (Clarifications Q2).
- `receipt.number` é o próprio `id` da comanda em string (decisão Q4 — nenhum número sequencial novo).

**Alternatives considered**:
- Manter `payment_method` singular no response — rejeitado; perde informação em caso de split.
- Adicionar `payment_method` agregado (ex.: "Multiple") — rejeitado; melhor ser explícito no array.

---

## Decisão 7: Tratamento de `cashier_tickets.payment_method` no modo split

**Decision**: Preencher `cashier_tickets.payment_method` com o método da entrada de maior valor em `payments[]` (desempate: primeira). A coluna é NOT NULL DEFAULT `'dinheiro'` no schema atual e é lida por consultas legadas (ex.: dashboards antigos).

**Rationale**:
- Manter a coluna populada evita regressões em leitores legados.
- A fonte de verdade para split passa a ser `payment_records` — essa coluna é apenas "hint" para UI simples.

**Alternatives considered**:
- Deixar um valor sentinela como "Multiple" — rejeitado; valor fora do domínio pode quebrar filtros/agrupamentos existentes.
- Deprecar a coluna — rejeitado; ainda há leitores; deprecação requer feature separada.

---

## Decisão 8: Permissão — `admin` e `receptionist` (Clarifications Q5)

**Decision**: Autorização no Route Handler segue o padrão `commands/open` e `customers`: `ALLOWED_ROLES = ["admin", "receptionist"] as const`.

**Rationale**:
- O CHECK da tabela `profiles` (migração 001) só permite `admin | professional | receptionist`. Usar `cashier` quebraria a verificação — não existe tal role no banco.
- A rota `commands/[id]/route.ts` usa `["admin", "cashier"]` mas isso é um bug remanescente (nunca passa pela allowlist porque `cashier` não é role válida). Não replicar.

**Alternatives considered**: `admin` sozinho — rejeitado (operadores de caixa precisam operar); introduzir role `cashier` — rejeitado (fora de escopo, exigiria migração do CHECK e reclassificação de usuários).

---

## Decisão 9: Observabilidade / logs

**Decision**: `financial_audit_log` já é o log oficial. Não adicionar logger externo. Em caso de 500, o Route Handler devolve `{ error: "internal_error" }` sem exposição de detalhes do DB.

**Rationale**: Constitution §V exige log imutável com `user_id`, `salon_id`, timestamp e amount before/after — `financial_audit_log` (migração 032) atende todos. Duplicar em outro sistema seria ruído.

---

## Decisão 10: Invalidação de cache no hook cliente

**Decision**: `useCloseCommand` invalida, após sucesso:
- `["commands", "open"]` (lista de comandas abertas sai)
- `["commands", "detail", ticketId]` (detalhe reflete `is_paid=true`)
- `["dashboard", "metrics"]` e `["dashboard", "recent-commands"]` (o dashboard precisa refletir o fechamento e receita do dia)

**Rationale**: Padrão React Query v5 já usado em `useOpenCommand` e `useAddService`. Evita stale data visível ao usuário.

**Alternatives considered**: Refetch manual — rejeitado; invalidação declarativa é mais robusta e composicional.
