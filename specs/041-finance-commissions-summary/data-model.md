# Data Model: Listar Comissões (Todos) (041)

## Entidade de Resposta (projeção)

### `commission_summary_item` (derivada)

Representa uma linha da lista `commissions` no retorno da API.

**Campos**:
- `employee_id` (integer): identificador público do funcionário (`employees.public_id`).
- `employee_name` (text): nome do funcionário.
- `total_commission` (number em reais): soma das comissões do período.
- `services_count` (integer): quantidade total de serviços considerados.
- `advances` (number em reais): soma dos adiantamentos aprovados e pagos no período.
- `net_due` (number em reais): `total_commission - advances`.
- `paid` (boolean): nesta versão, sempre `false`.

**Invariantes**:
- Funcionário ativo sem movimento no período retorna com campos monetários e contagem em zero.
- `net_due` pode ser negativo quando `advances > total_commission`.

---

## Entidades de Domínio Reutilizadas

### `employees`
- Fonte de cadastro de funcionários ativos do salão.
- Campos relevantes: `id` (uuid interno), `public_id` (integer público), `name`, `salon_id`, `deleted_at`.

### `cashier_ticket_items`
- Fonte de serviços executados por funcionário.
- Campos relevantes: `employee_id`, `service_id`, `price` (centavos), `cashier_ticket_id`, `deleted_at`.

### `cashier_tickets`
- Fonte de elegibilidade por pagamento e data.
- Campos relevantes: `id`, `salon_id`, `is_paid`, `close_time`, `deleted_at`.

### `services`
- Fonte da taxa de comissão.
- Campos relevantes: `id`, `commission_rate`.

### `employee_advances`
- Fonte de descontos no período.
- Campos relevantes: `employee_id`, `salon_id`, `amount` (centavos), `status`, `paid_at`.

---

## Função SQL Nova

### `public.get_commissions_summary`

**Assinatura proposta**:
```sql
get_commissions_summary(
  p_salon_id uuid,
  p_from date,
  p_to date,
  p_period text
) returns jsonb
```

**Comportamento esperado**:
1. Resolver período efetivo:
   - usar `p_from/p_to` quando ambos vierem;
   - senão, derivar de `p_period` (`day|week|month|all`);
   - para `week`, usar segunda-domingo;
   - referência temporal: `America/Sao_Paulo`.
2. Validar período e retornar `invalid_period` quando necessário.
3. Selecionar todos os funcionários ativos do salão.
4. Agregar comissões por funcionário a partir de comandas pagas e itens não deletados.
5. Agregar `advances` por funcionário com `status='approved'` e `paid_at` no período.
6. Calcular `net_due`, `total_commissions`, `total_paid`, `total_pending`.
7. Retornar envelope com `status='ok'` e payload final.

**Status de retorno**:
- `ok`
- `invalid_period`

---

## Regras de Validação por Camada

### API (Zod)
- `period`: enum `day | week | month | all` (opcional).
- `from`: `YYYY-MM-DD` (opcional).
- `to`: `YYYY-MM-DD` (opcional).
- `from` e `to` devem ser informados juntos.

### Banco
- Filtragem obrigatória por `salon_id`.
- Comissões somente de `cashier_tickets.is_paid = true`.
- Itens soft-deletados (`cti.deleted_at IS NOT NULL`) são ignorados.

---

## Conversão Monetária

- Persistência e cálculo: centavos (`integer`).
- Resposta HTTP: reais (`number`), convertidos apenas na borda da API.
