# Data Model: Registrar Pagamento (038)

## Entidades Alteradas

### `cashier_tickets` (existente)

**Novos/ajustados campos de interesse**:
- `public_id integer GENERATED ALWAYS AS IDENTITY` (novo, único).
- `is_paid boolean` (já existente, passa a ser atualizado também por `register_cashier_payment`).
- `close_time timestamptz` (preenchido ao fechar no fluxo desta função).
- `payment_method text` (atualizado com método do pagamento que fecha).

**Invariantes**:
- Se `is_paid=true`, não aceita novo pagamento via endpoint #36.
- `public_id` é identificador público; `id uuid` continua sendo chave técnica.

---

### `payment_records` (existente)

**Novos/ajustados campos de interesse**:
- `public_id integer GENERATED ALWAYS AS IDENTITY` (novo, único).
- `cashier_ticket_id uuid` (FK para comanda).
- `payment_method text CHECK IN ('Dinheiro','PIX','Cartão')`.
- `amount integer > 0` (centavos).
- `recorded_by uuid` (usuário autenticado).

**Observação de contrato**:
- API retorna `id` numérico = `payment_records.public_id`.
- API retorna `comanda_id` numérico = `cashier_tickets.public_id`.

---

## Entidades Reutilizadas no Fechamento Automático

### `employee_commissions`
- Recebe inserts quando o pagamento acumulado atinge/excede total e a comanda é fechada.
- 1 linha por item elegível da comanda (mesmo comportamento do fechamento completo).

### `financial_audit_log`
- Recebe entrada imutável quando houver fechamento automático via pagamento.
- Campos mínimos: `salon_id`, `user_id`, `action`, `entity_type`, `entity_id`, `amount_before`, `amount_after`.

---

## Função SQL Nova

### `public.register_cashier_payment`

**Assinatura proposta**:
```sql
register_cashier_payment(
  p_ticket_public_id integer,
  p_salon_id uuid,
  p_user_id uuid,
  p_payment_method text,
  p_amount integer
) returns jsonb
```

**Fluxo transacional**:
1. Buscar comanda por `public_id + salon_id` com `FOR UPDATE`.
2. Retornar `not_found` se inexistente/soft-deletada.
3. Retornar `already_paid` se `is_paid=true`.
4. Inserir linha em `payment_records`.
5. Calcular `total_paid_before` e `total_paid_after`.
6. Se `total_paid_after >= total_amount`:
   - atualizar `cashier_tickets` (`is_paid=true`, `close_time=now()`, `payment_method=p_payment_method`);
   - gerar `employee_commissions` para itens elegíveis;
   - inserir `financial_audit_log` com ação de fechamento.
7. Retornar JSON com dados do pagamento criado.

**Status de retorno esperados**:
- `ok`
- `not_found`
- `already_paid`
- `invalid_amount`

---

## Regras de Validação por Camada

### API (Zod)
- `comanda_id`: inteiro positivo.
- `payment_method`: enum `Dinheiro | PIX | Cartão`.
- `amount`: número > 0 e finito (reais na API).
- `reference`: opcional string; ignorado na persistência.

### Banco
- `payment_records.amount > 0`.
- `payment_method` no domínio permitido.
- isolamento por `salon_id` aplicado no lookup transacional.

---

## Conversão de Valores

- Entrada API: `amount` em reais (ex.: `540.00`).
- Persistência: `amount` em centavos (`54000`).
- Saída API: volta para reais com 2 casas.

---

## Mapeamento de Identificadores

- `cashier_tickets.id (uuid)` → interno.
- `cashier_tickets.public_id (integer)` → `comanda_id` na API.
- `payment_records.id (uuid)` → interno.
- `payment_records.public_id (integer)` → `id` na API.
