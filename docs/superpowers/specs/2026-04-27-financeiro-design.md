# Design: Módulo Financeiro — Despesas, Vales, Vendas, Pagamentos, Fluxo de Caixa

**Data:** 2026-04-27
**Branch de origem:** `staging`
**Specs gerados:** 047, 048, 049

---

## Visão Geral

Implementação do módulo financeiro completo do Lumy em 3 specs sequenciais, agrupados por afinidade de dados e dependência:

| Spec | Módulos | Dependências |
|------|---------|--------------|
| 047 | Despesas + Vales | Nenhuma (tabelas independentes) |
| 048 | Vendas + Pagamentos | `cashier_tickets`, `payment_records` |
| 049 | Fluxo de Caixa | Specs 047 + 048 |

---

## Modelo de Dados

### Tabelas existentes (sem alteração estrutural)

- `cashier_tickets` — fonte de dados de Vendas (leitura pura, status=finalizada)
- `financial_audit_log` — log de auditoria, já ativo

### Tabelas existentes que precisam de adaptação

#### `payment_records`
- Tornar `cashier_ticket_id` nullable → permite pagamentos avulsos
- Adicionar coluna `status text CHECK (status IN ('aprovado', 'recusado', 'estornado'))` DEFAULT 'aprovado'
- Adicionar coluna `description text` → descrição para pagamentos manuais

#### `employee_advances`
- Adicionar coluna `due_date date` → Vencimento
- Adicionar coluna `reason text` → Motivo (complementa `description` existente)
- Adicionar coluna `settlement_type text CHECK (settlement_type IN ('manual', 'commission'))` nullable
- Remapear status: `'pending' | 'approved'` → exibido como **Ativo**; novo valor `'quitado'` → exibido como **Quitado**; `'rejected'` → mantido para histórico

### Novas tabelas

#### `expenses`
```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()
salon_id      uuid NOT NULL REFERENCES salons(id) ON DELETE CASCADE
public_id     integer GENERATED ALWAYS AS IDENTITY  -- prefixo DSP-
description   text NOT NULL
category      text NOT NULL CHECK (category IN (
                'Despesa Fixa', 'Estoque', 'Marketing', 'Manutenção', 'Serviços'))
amount        integer NOT NULL CHECK (amount > 0)   -- centavos
due_date      date NOT NULL
paid_at       timestamptz                            -- NULL = pendente
created_by    uuid NOT NULL
notes         text
deleted_at    timestamptz
created_at    timestamptz NOT NULL DEFAULT now()
updated_at    timestamptz NOT NULL DEFAULT now()
```
RLS: isolamento por `salon_id`. Auditoria via `financial_audit_log` em create/update/delete.

#### `cash_flow_entries`
```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()
salon_id      uuid NOT NULL REFERENCES salons(id) ON DELETE CASCADE
description   text NOT NULL
amount        integer NOT NULL CHECK (amount > 0)   -- centavos
type          text NOT NULL CHECK (type IN ('entrada', 'saida'))
category      text NOT NULL
entry_date    date NOT NULL DEFAULT CURRENT_DATE
created_by    uuid NOT NULL
notes         text
created_at    timestamptz NOT NULL DEFAULT now()
updated_at    timestamptz NOT NULL DEFAULT now()
```
RLS: isolamento por `salon_id`.

---

## Spec 047 — Despesas + Vales

### Rotas
- `/despesas` — gerenciamento de despesas operacionais
- `/vales` — gestão de adiantamentos de colaboradores

### Despesas

**KPIs (via RPC `get_despesas_kpis`):**
- Total do Mês
- Despesas Pagas
- Despesas Pendentes
- Vencidas (due_date < hoje AND paid_at IS NULL)

**Componentes:**
```
features/despesas/
├── index.ts
├── types.ts
├── actions/
│   ├── get-despesas.ts           -- lista com filtros
│   ├── get-despesas-kpis.ts      -- KPIs + breakdown categoria
│   ├── create-despesa.ts
│   ├── update-despesa.ts
│   └── marcar-pago.ts            -- set paid_at = now()
└── components/
    ├── despesas-page.tsx
    ├── despesas-kpi-cards.tsx
    ├── despesas-por-categoria.tsx -- barras horizontais com %
    ├── registro-despesas-table.tsx
    ├── nova-despesa-dialog.tsx    -- campos: descrição, categoria, valor, vencimento
    └── marcar-pago-button.tsx     -- ação inline na linha da tabela
```

**Fluxo de status:**
- `paid_at IS NULL AND due_date >= hoje` → **Pendente** (badge amarelo)
- `paid_at IS NULL AND due_date < hoje` → **Vencida** (badge vermelho)
- `paid_at IS NOT NULL` → **Pago** (badge verde)

### Vales

**KPIs (via RPC `get_vales_kpis`):**
- Vales Ativos (status IN ('pending','approved'))
- Total Concedido (mês)
- Colaboradores com Vale (distinct employee_id com vale ativo)
- Taxa de Quitação (quitados / total do mês × 100)

**Componentes:**
```
features/vales/
├── index.ts
├── types.ts
├── actions/
│   ├── get-vales.ts
│   ├── get-vales-kpis.ts
│   ├── create-vale.ts
│   └── quitar-vale.ts            -- escolha: manual | commission_deduction
└── components/
    ├── vales-page.tsx
    ├── vales-kpi-cards.tsx
    ├── resumo-por-profissional.tsx -- Em aberto / Quitado por colaborador
    ├── historico-vales-table.tsx
    ├── novo-vale-dialog.tsx        -- colaborador, motivo, valor, vencimento
    └── quitar-vale-dialog.tsx      -- tipo: manual ou desconto em comissão
```

**Fluxo de status:**
- status `pending` ou `approved` → exibe **Ativo** (badge amarelo)
- status `quitado` → exibe **Quitado** (badge verde)

**Quitação por comissão:** ao quitar com `settlement_type = 'commission'`, registra desconto negativo em `employee_commissions` vinculado ao vale.

---

## Spec 048 — Vendas + Pagamentos

### Rotas
- `/vendas` — histórico de vendas (comandas finalizadas)
- `/pagamentos` — transações e formas de pagamento

### Vendas

**Fonte de dados:** `cashier_tickets` WHERE `status = 'finalizada'` JOIN `cashier_ticket_items` JOIN `customers` JOIN `employees`.

**KPIs (via RPC `get_vendas_kpis`):**
- Vendas Hoje (soma `total_amount` de hoje)
- Ticket Médio (média `total_amount` do período)
- Total de Vendas (count)
- Clientes Atendidos (distinct `customer_id`)

**Componentes:**
```
features/vendas/
├── index.ts
├── types.ts
├── actions/
│   ├── get-vendas.ts             -- lista com filtro de período
│   └── get-vendas-kpis.ts
└── components/
    ├── vendas-page.tsx
    ├── vendas-kpi-cards.tsx
    ├── historico-vendas-table.tsx -- ID=VND-{public_id}, período, filtros
    └── exportar-button.tsx        -- CSV com dados do período filtrado
```

*Sem "+ Nova Venda": o fluxo de venda passa exclusivamente pela Comanda.*

**ID de exibição:** `VND-{cashier_ticket.public_id}`

### Pagamentos

**Fonte de dados:** `payment_records` (após adaptação com `cashier_ticket_id` nullable).

**KPIs (via RPC `get_pagamentos_kpis`):**
- Total Recebido Hoje
- Pagamentos Aprovados (count, hoje)
- Pagamentos Pendentes (count status='pendente')
- Taxa de Aprovação (aprovados / total)

**Componentes:**
```
features/pagamentos/
├── index.ts
├── types.ts
├── actions/
│   ├── get-pagamentos.ts
│   ├── get-pagamentos-kpis.ts
│   └── registrar-pagamento.ts    -- avulso OU vinculado a comanda existente
└── components/
    ├── pagamentos-page.tsx
    ├── pagamentos-kpi-cards.tsx
    ├── distribuicao-forma-pagamento.tsx -- barras: Crédito, PIX, Débito, Dinheiro
    ├── transacoes-table.tsx             -- ID=PAG-{public_id}
    └── registrar-pagamento-dialog.tsx   -- busca comanda OU lança avulso
```

**Status de pagamento:** aprovado (verde) | recusado (vermelho) | estornado (laranja)

**Formas de pagamento:** Cartão de Crédito | Cartão de Débito | PIX | Dinheiro (expande os valores atuais de `payment_records`)

---

## Spec 049 — Fluxo de Caixa

### Rota
- `/fluxo-de-caixa`

### Fontes de dados agregadas

| Tipo | Fonte | Classificação |
|------|-------|--------------|
| Receita de serviços | `payment_records` (aprovados) | Entrada |
| Despesas pagas | `expenses` (paid_at IS NOT NULL) | Saída |
| Vales quitados | `employee_advances` (status=quitado) | Saída |
| Lançamentos manuais | `cash_flow_entries` | Entrada ou Saída |

**Aggregação via RPC `get_cash_flow_summary(p_salon_id, p_start, p_end)`** — retorna movimentações unificadas com origem tipada.

**KPIs:**
- Saldo Atual (entradas - saídas acumulado)
- Entradas do Mês
- Saídas do Mês
- Margem % ((entradas - saídas) / entradas × 100)

**Componentes:**
```
features/fluxo-de-caixa/
├── index.ts
├── types.ts
├── actions/
│   ├── get-cash-flow-summary.ts
│   ├── get-cash-flow-kpis.ts
│   └── create-cash-flow-entry.ts  -- lançamento manual
└── components/
    ├── fluxo-de-caixa-page.tsx
    ├── fluxo-kpi-cards.tsx
    ├── resumo-trimestral.tsx        -- expansível por mês: Entradas/Saídas/Saldo
    ├── movimentacoes-table.tsx      -- unificada, com badge Entrada/Saída
    └── novo-lancamento-dialog.tsx   -- tipo, descrição, valor, categoria, data
```

---

## Decisões Técnicas Transversais

- **Valores monetários:** sempre `integer` (centavos) no banco; formatados em BRL na UI (`Intl.NumberFormat`)
- **Datas:** UTC no banco, exibição convertida com `date-fns-tz`
- **KPIs:** via RPCs Postgres (evita N+1, padrão já usado em `get_comandas_board`)
- **Mutações:** Server Actions com validação Zod
- **Queries:** React Query com `staleTime: 30_000`
- **RLS:** todas as tabelas novas/adaptadas com policy por `salon_id`
- **Auditoria:** `create-despesa`, `registrar-pagamento-avulso`, `quitar-vale` → `financial_audit_log`
- **Responsividade:** tabelas convertidas em cards em mobile (≤ 768px), conforme `RESPONSIVIDADE.md`
- **Sem `any` implícito:** TypeScript strict em todos os arquivos
- **IDs de exibição:** `DSP-`, `VLE-`, `VND-`, `PAG-` prefixados com `public_id` sequencial

---

## Ordem de Implementação Recomendada

```
Spec 047 (Despesas → Vales)
    ↓
Spec 048 (Vendas → Pagamentos)
    ↓
Spec 049 (Fluxo de Caixa)
```

Dentro de cada spec, Despesas antes de Vales e Vendas antes de Pagamentos, pois seguem o mesmo padrão e o primeiro serve de template para o segundo.
