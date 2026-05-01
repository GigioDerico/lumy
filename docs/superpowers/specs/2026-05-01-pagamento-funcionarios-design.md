# Feature Specification: Pagamento de Funcionários

**Feature Branch**: `041-pagamento-funcionarios`  
**Created**: 2026-05-01  
**Status**: Approved  
**Input**: Função de fechamento e pagamento de comissões de colaboradores

---

## User Scenarios & Testing

### User Story 1 — Visualizar Comissões Não Pagas (Priority: P1)

O administrador precisa visualizar todos os serviços realizados por um colaborador em um período que ainda não foram pagos, com opção de selecionar individualmente ou em lote para fechamento.

**Acceptance Scenarios**:

1. **Given** que o administrador está autenticado, **When** ele seleciona um colaborador e um período, **Then** o sistema lista todas as comissões não pagas desse colaborador no período.
2. **Given** que existem comissões não pagas, **When** o admin seleciona algumas via checkbox, **Then** o total selecionado é atualizado em tempo real.
3. **Given** que o admin clica em "Selecionar todos", **When** a ação é processada, **Then** todas as comissões visíveis ficam selecionadas.
4. **Given** que não há comissões no período, **When** a tela carrega, **Then** mostra estado vazio com mensagem "Nenhuma comissão pendente no período".

### User Story 2 — Fechar Pagamento com Desconto de Vales (Priority: P1)

O administrador fecha um pagamento agrupando comissões selecionadas, com opção de descontar vales em aberto do colaborador.

**Acceptance Scenarios**:

1. **Given** que o admin selecionou comissões, **When** clica em "Fechar Pagamento", **Then** um modal abre com o total de comissão e opção de abater vales.
2. **Given** que o admin escolhe "Sim" para abater vales, **When** seleciona vales da lista, **Then** o valor líquido é recalculado (comissão - vales).
3. **Given** que o admin confirma o fechamento, **When** a transação é processada, **Then** as comissões são marcadas como vinculadas ao fechamento, os vales ficam com status `quitado`, e um registro de fechamento `pending` é criado.
4. **Given** que o total de vales excede a comissão, **When** o admin tenta fechar, **Then** o sistema bloqueia com erro "Vales não podem exceder comissão".

### User Story 3 — Efetivar Pagamento de Fechamento (Priority: P1)

O administrador paga um fechamento pendente, transformando-o em despesa não paga no fluxo financeiro.

**Acceptance Scenarios**:

1. **Given** que existe um fechamento com status `pending`, **When** o admin clica em "Fazer Pagamento", **Then** o sistema cria uma despesa com categoria `Folha de Pagamento`.
2. **Given** que o pagamento é confirmado, **When** a transação é processada, **Then** o fechamento muda para status `paid` e fica vinculado à despesa criada.
3. **Given** que o admin tenta pagar um fechamento já pago, **When** a requisição é feita, **Then** o sistema retorna 409 Conflict.

### User Story 4 — Visualizar Histórico de Fechamentos (Priority: P2)

O administrador visualiza todos os fechamentos realizados (pendentes e pagos) para acompanhar o histórico de pagamentos por colaborador.

**Acceptance Scenarios**:

1. **Given** que o admin seleciona um colaborador, **When** a tela carrega, **Then** a seção inferior mostra todos os fechamentos do colaborador ordenados por data decrescente.
2. **Given** que existem fechamentos pendentes, **When** o admin visualiza a lista, **Then** cada item mostra botão "Pagar".
3. **Given** que o admin clica em "Detalhes", **When** a ação é processada, **Then** um modal/drawer mostra as comissões e vales vinculados ao fechamento.

---

## Edge Cases

- Comissão vinculada a outro closure (race condition): transação reverte, retorna 409.
- Vale já quitado por outro fechamento: transação reverte, retorna 409.
- Funcionário excluído após fechamento: closures existentes permanecem, mas não aparecem mais em novas listas.
- Período sem comissões: tabela vazia com estado de empty state.
- Seleção parcial de comissões em página com paginação: checkboxes por página, "Selecionar todos" seleciona apenas os visíveis.
- Vale com valor maior que comissão total selecionada: bloqueio no frontend + validação no backend.
- Múltiplos fechamentos pendentes para o mesmo funcionário: permitido, mas o admin paga um por vez.

---

## Requirements

### Functional Requirements

- **FR-001**: Somente administradores podem acessar a tela de pagamentos e executar operações de fechamento/pagamento.
- **FR-002**: A tela lista comissões não pagas (`closure_id IS NULL`) filtradas por colaborador e período.
- **FR-003**: O admin pode selecionar comissões individualmente ou em lote via checkbox.
- **FR-004**: O modal de fechamento exibe o total de comissão e permite descontar vales em aberto (`status IN ('pending', 'approved')`).
- **FR-005**: Ao confirmar fechamento, as comissões selecionadas recebem `closure_id`, os vales descontados mudam para `quitado` com `settlement_type = 'commission'`, e um registro `pending` é criado em `employee_payment_closures`.
- **FR-006**: Ao pagar um fechamento, o sistema cria uma despesa em `expenses` com categoria `Folha de Pagamento` e vincula ao fechamento via `expense_id`.
- **FR-007**: A lista de fechamentos mostra todos os registros do colaborador com status, valores e ações disponíveis.
- **FR-008**: A interface é responsiva: tabela vira cards em mobile, modais fullscreen, menu acessível.

### Key Entities

- **EmployeePaymentClosure**: Registro de fechamento de pagamento. Agrupa comissões e vales descontados. Status: `pending` | `paid`.
- **EmployeePaymentClosureVale**: Junction que rastreia quais vales foram descontados em qual fechamento.
- **EmployeeCommission**: Recebe campo `closure_id` nullable para vinculação.
- **Expense**: Recebe nova categoria `Folha de Pagamento` para registros de pagamento de colaboradores.

---

## Success Criteria

- **SC-001**: Listagem de comissões não pagas por colaborador e período em < 2s.
- **SC-002**: Fechamento é atômico — todas as operações (comissões, vales, closure) são confirmadas juntas ou revertidas.
- **SC-003**: Closure pendente aparece na lista de fechamentos imediatamente após criação.
- **SC-004**: Despesa é criada corretamente com categoria `Folha de Pagamento` ao pagar fechamento.
- **SC-005**: 100% das tentativas de fechamento com vales > comissão são bloqueadas.
- **SC-006**: Interface funciona em mobile (320px), tablet (768px) e desktop (1024px+).
- **SC-007**: Touch targets >= 44x44px, sem overflow horizontal, tabelas convertidas para cards em mobile.

---

## Data Model

### New Table: `employee_payment_closures`

```sql
CREATE TABLE IF NOT EXISTS public.employee_payment_closures (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id               uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  employee_id            uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  public_id              integer GENERATED ALWAYS AS IDENTITY,
  period_from            date NOT NULL,
  period_to              date NOT NULL,
  total_commission_cents integer NOT NULL CHECK (total_commission_cents >= 0),
  total_vales_cents      integer NOT NULL DEFAULT 0 CHECK (total_vales_cents >= 0),
  net_amount_cents       integer NOT NULL,
  status                 text NOT NULL CHECK (status IN ('pending', 'paid')),
  expense_id             uuid REFERENCES public.expenses(id) ON DELETE SET NULL,
  created_by             uuid NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS employee_payment_closures_salon_public_id_idx
  ON public.employee_payment_closures (salon_id, public_id);
CREATE INDEX IF NOT EXISTS employee_payment_closures_salon_employee_status_idx
  ON public.employee_payment_closures (salon_id, employee_id, status);

DROP TRIGGER IF EXISTS set_employee_payment_closures_updated_at ON public.employee_payment_closures;
CREATE TRIGGER set_employee_payment_closures_updated_at
  BEFORE UPDATE ON public.employee_payment_closures
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.employee_payment_closures ENABLE ROW LEVEL SECURITY;

-- RLS policies: select/insert/update by salon member
```

### New Table: `employee_payment_closure_vales`

```sql
CREATE TABLE IF NOT EXISTS public.employee_payment_closure_vales (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  closure_id   uuid NOT NULL REFERENCES public.employee_payment_closures(id) ON DELETE CASCADE,
  vale_id      uuid NOT NULL REFERENCES public.employee_advances(id) ON DELETE RESTRICT,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS employee_payment_closure_vales_closure_idx
  ON public.employee_payment_closure_vales (closure_id);
CREATE INDEX IF NOT EXISTS employee_payment_closure_vales_vale_idx
  ON public.employee_payment_closure_vales (vale_id);

ALTER TABLE public.employee_payment_closure_vales ENABLE ROW LEVEL SECURITY;
```

### Altered Table: `employee_commissions`

```sql
ALTER TABLE public.employee_commissions
  ADD COLUMN IF NOT EXISTS closure_id uuid REFERENCES public.employee_payment_closures(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS employee_commissions_closure_idx
  ON public.employee_commissions (closure_id);
CREATE INDEX IF NOT EXISTS employee_commissions_unpaid_idx
  ON public.employee_commissions (salon_id, employee_id, created_at DESC)
  WHERE closure_id IS NULL;
```

### Altered Table: `expenses`

```sql
ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS expenses_category_check;

ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_category_check
  CHECK (category IN ('Despesa Fixa', 'Estoque', 'Marketing', 'Manutenção', 'Serviços', 'Folha de Pagamento'));
```

---

## API / RPC Specification

### `get_unpaid_commissions(p_salon_id, p_employee_public_id, p_from, p_to)`

Returns unpaid commissions for a given employee in a date range.

**Fields returned:**
- `commission_id` (uuid)
- `ticket_public_id` (integer)
- `service_name` (text)
- `customer_name` (text)
- `commission_cents` (integer)
- `date` (date, from ticket close_time)

### `close_employee_payment(p_salon_id, p_employee_public_id, p_from, p_to, p_commission_ids[], p_vale_ids[], p_created_by)`

Atomically creates a closure, links commissions, and settles vales.

**Validation:**
- All `p_commission_ids` must belong to the employee and have `closure_id IS NULL`.
- All `p_vale_ids` must belong to the employee and have `status IN ('pending', 'approved')`.
- `SUM(vale.amount) <= SUM(commission.amount)`.

**Returns:** `closure_public_id`, `net_amount_cents`.

### `get_employee_payment_closures(p_salon_id, p_employee_public_id, p_status)`

Returns closures for an employee, optionally filtered by status.

**Fields returned:**
- `public_id`, `period_from`, `period_to`, `total_commission_cents`, `total_vales_cents`, `net_amount_cents`, `status`, `created_at`, `expense_id`.

### `pay_employee_closure(p_salon_id, p_closure_public_id, p_created_by)`

Atomically pays a pending closure by creating an expense record.

**Steps:**
1. Fetch closure by `public_id` + `salon_id`, verify `status = 'pending'`.
2. Insert into `expenses` with category `'Folha de Pagamento'`.
3. Update closure `status = 'paid'`, `expense_id = new_expense.id`.

**Returns:** `expense_public_id`.

---

## UI Components

### `PagamentosPage` (`features/pagamentos/components/pagamentos-page.tsx`)

Main page. Layout:
- Date range picker (period selector)
- Employee dropdown filter
- KPI cards: `Vales em Aberto`, `Comissão Período`, `Total em Aberto`
- Commissions table with checkboxes
- Action buttons: "Fechar Pagamento", "Fazer Pagamento"
- Closures list section

### `ComissoesTable` (`features/pagamentos/components/comissoes-table.tsx`)

Desktop: standard table (DATA, ID, SERVIÇO, CLIENTE, VALOR, COLABORADOR, checkbox).
Mobile: cards with the same info + checkbox.

### `FecharPagamentoModal` (`features/pagamentos/components/fechar-pagamento-modal.tsx`)

- Employee name
- Total commission (readonly)
- Radio: "Vai abater algum vale?" Não / Sim
- If Sim: list of open vales with checkboxes + total
- Net amount = commission - vales
- Button: "Fechar Valores"

### `FazerPagamentoModal` (`features/pagamentos/components/fazer-pagamento-modal.tsx`)

- Closure details: período, comissão, vales, líquido
- Confirmation message: "Confirmar pagamento de R$ {net_amount} para {employee_name}?"
- Button: "Confirmar Pagamento"
- Chamado ao clicar "Pagar" em um closure pendente na lista

### `ClosuresList` (`features/pagamentos/components/closures-list.tsx`)

- Table of closures: Período, Comissão, Vales, Líquido, Status, Ações
- Actions: "Pagar" (pending), "Detalhes" (all)

### Hooks

- `useUnpaidCommissions(employeePublicId, from, to)`
- `useEmployeeClosures(employeePublicId, status?)`
- `useClosePayment()` — mutation
- `usePayClosure()` — mutation
- `useEmployeeOpenVales(employeePublicId)`

---

## Error Handling

| Error | Frontend | Backend |
|-------|----------|---------|
| No commissions selected | Button disabled + tooltip | N/A |
| Vales > Commission | Inline validation, block submit | 422 Unprocessable Entity |
| Closure already paid | N/A (button hidden) | 409 Conflict |
| Commission already linked | Retry or refresh list | 409 Conflict, transaction rollback |
| Vale already settled | Retry or refresh list | 409 Conflict, transaction rollback |
| Employee not found | Dropdown validation | 404 Not Found |
| Unauthorized | Redirect to login | 403 Forbidden |

---

## Responsiveness

Follows `lumy-design-system/project/RESPONSIVIDADE.md`:

- **Mobile (320-767px):**
  - Date picker: stacked inputs
  - KPI cards: vertical stack, full width
  - Commissions: cards instead of table rows
  - Modals: full screen
  - Buttons: full width, min 44px height

- **Tablet (768-1023px):**
  - KPI cards: 2-column grid
  - Commissions: table with horizontal scroll if needed
  - Modals: centered, max-width 600px

- **Desktop (1024px+):**
  - KPI cards: 3-column grid
  - Full table with all columns
  - Sidebar fully visible
  - Modals: centered, max-width 700px

---

## Assumptions

- `employee_commissions` já é populado automaticamente quando um ticket é fechado/pago.
- `employee_advances` já tem os campos `settlement_type`, `settled_at`, `settled_by` (migration 052).
- A categoria `Folha de Pagamento` é adicionada à constraint de `expenses`.
- Apenas admins (`role = 'admin'`) acessam esta tela.
- Pagamento efetivo (dinheiro/transferência) é feito fora do sistema; o "Fazer Pagamento" apenas registra a despesa.

---

## Migration Order

1. `072_create_employee_payment_closures.sql` — new tables + RLS
2. `073_add_folha_pagamento_category.sql` — alter expenses check constraint
3. `074_create_pagamento_rpcs.sql` — RPCs: get_unpaid_commissions, close_employee_payment, get_employee_payment_closures, pay_employee_closure
