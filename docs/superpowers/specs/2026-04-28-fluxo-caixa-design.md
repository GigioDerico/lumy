# Fluxo de Caixa — Design Spec

## Objetivo

Criar o módulo **Fluxo de Caixa** do Lumy: uma visão consolidada de entradas e saídas financeiras do salão, com KPIs por período, resumo histórico agrupado e lista completa de movimentações com filtros.

---

## Fontes de dados

| Tipo | Tabela | Condição de inclusão |
|------|--------|----------------------|
| Entrada | `payment_records` | `status = 'aprovado'` e `paid_at` dentro do período |
| Saída | `expenses` | `paid_at IS NOT NULL` e `paid_at` dentro do período |

**Vales (`employee_advances`) não entram no Fluxo de Caixa** — são adiantamentos internos, gerenciados exclusivamente no módulo `/vales`.

### Descrição de cada movimentação

- **Entrada (payment_records)**: usa o campo `description` quando preenchido; caso contrário, `'Pagamento de Comanda'` se `cashier_ticket_id IS NOT NULL`, senão `'Pagamento Avulso'`.
- **Saída (expenses)**: usa o campo `description` da despesa.

### Categoria de cada movimentação

- **Entrada**: sempre `'Receita'`
- **Saída**: herda o campo `category` da despesa (`Despesa Fixa`, `Estoque`, `Marketing`, `Manutenção`, `Serviços`)

---

## KPIs

| Campo | Cálculo |
|-------|---------|
| `entradas` | `SUM(payment_records.amount)` WHERE status='aprovado' no período |
| `saidas` | `SUM(expenses.amount)` WHERE paid_at IS NOT NULL no período |
| `saldo` | `entradas - saidas` |
| `margem` | `(saldo / entradas) * 100` se entradas > 0, senão `0` |

Todos os valores são armazenados em **centavos** (integer) e convertidos para reais no frontend via `centsToReais()`.

---

## Filtro de período

Opções disponíveis: **Semana / Mês / Trimestre / Ano / Intervalo personalizado**

Padrão ao entrar na página: **Mês corrente**.

### Agrupamento do Resumo por sub-período

O frontend envia `groupBy` com base no período selecionado:

| Período selecionado | `groupBy` enviado | Linhas exibidas |
|---------------------|-------------------|-----------------|
| Semana | `'day'` | 7 linhas (dias) |
| Mês | `'week'` | 4–5 linhas (semanas) |
| Trimestre | `'month'` | 3 linhas (meses) |
| Ano | `'month'` | 12 linhas (meses) |
| Personalizado | `'month'` | meses do range |

---

## Arquitetura — Dual-RPC

### RPC 1: `get_fluxo_caixa_kpis`

```sql
get_fluxo_caixa_kpis(
  p_salon_id uuid,
  p_start    timestamptz,
  p_end      timestamptz,
  p_group_by text  -- 'day' | 'week' | 'month'
)
```

Retorna JSON:

```json
{
  "entradas": 4250000,
  "saidas":   1820000,
  "saldo":    2430000,
  "margem":   57.2,
  "resumo": [
    { "label": "Abril",    "entradas": 4250000, "saidas": 1820000, "saldo": 2430000 },
    { "label": "Março",    "entradas": 3890000, "saidas": 1650000, "saldo": 2240000 },
    { "label": "Fevereiro","entradas": 3520000, "saidas": 1580000, "saldo": 1940000 }
  ]
}
```

- `label` para `'day'`: `'DD/MM'` | `'week'`: `'Sem N'` (número da semana no mês) | `'month'`: nome do mês em pt-BR
- Função com `SECURITY DEFINER` e `SET search_path = public`

### RPC 2: `get_movimentacoes`

```sql
get_movimentacoes(
  p_salon_id   uuid,
  p_start      timestamptz,
  p_end        timestamptz,
  p_tipo       text,    -- 'entrada' | 'saida' | null (todos)
  p_categoria  text,    -- categoria específica ou null (todas)
  p_page       integer, -- default 1
  p_page_size  integer  -- default 20
)
```

Retorna JSON:

```json
{
  "data": [
    {
      "id":        "uuid",
      "tipo":      "entrada",
      "date":      "2026-04-26T14:30:00Z",
      "descricao": "Vendas do dia",
      "categoria": "Receita",
      "amount":    125000
    }
  ],
  "total":    143,
  "entradas": 4250000,
  "saidas":   1820000,
  "saldo":    2430000
}
```

Implementado como `UNION ALL` entre `payment_records` (entradas) e `expenses` (saídas), ordenado por `date DESC`, com `LIMIT` e `OFFSET` para paginação.

---

## API Routes

### `GET /api/fluxo-caixa/kpis`

Query params: `start` (ISO date), `end` (ISO date), `groupBy` (`day|week|month`)

Roles: `admin`, `receptionist`

Chama a RPC `get_fluxo_caixa_kpis` e retorna o JSON diretamente.

### `GET /api/fluxo-caixa/movimentacoes`

Query params: `start`, `end`, `tipo` (opcional), `categoria` (opcional), `page` (default 1), `pageSize` (default 20, max 100)

Roles: `admin`, `receptionist`

Chama a RPC `get_movimentacoes` e retorna o JSON diretamente.

---

## Estrutura de arquivos

```
supabase/migrations/
  058_create_fluxo_caixa_rpcs.sql

app/api/fluxo-caixa/
  kpis/route.ts
  movimentacoes/route.ts

features/fluxo-caixa/
  types.ts
  hooks/
    use-fluxo-caixa-kpis.ts
    use-movimentacoes.ts
  components/
    fluxo-caixa-kpi-cards.tsx
    resumo-table.tsx
    movimentacoes-recentes.tsx
    movimentacoes-table.tsx
    fluxo-caixa-page.tsx
    movimentacoes-page.tsx
  index.ts

app/(dashboard)/fluxo-caixa/
  page.tsx
  movimentacoes/
    page.tsx

components/lumy/dashboard-shell.tsx  ← adicionar Fluxo de Caixa ao financeNavItems
```

---

## Tipos TypeScript

```typescript
// features/fluxo-caixa/types.ts

export type TipoMovimentacao = 'entrada' | 'saida';

export type GroupBy = 'day' | 'week' | 'month';

export type FluxoCaixaPeriodo = 'semana' | 'mes' | 'trimestre' | 'ano' | 'personalizado';

export interface ResumoItem {
  label: string;
  entradas: number;
  saidas: number;
  saldo: number;
}

export interface FluxoCaixaKpis {
  entradas: number;
  saidas: number;
  saldo: number;
  margem: number;
  resumo: ResumoItem[];
}

export interface Movimentacao {
  id: string;
  tipo: TipoMovimentacao;
  date: string;
  descricao: string;
  categoria: string;
  amount: number;
}

export interface MovimentacoesResult {
  data: Movimentacao[];
  total: number;
  entradas: number;
  saidas: number;
  saldo: number;
}

export interface MovimentacoesParams {
  start: string;
  end: string;
  tipo?: TipoMovimentacao;
  categoria?: string;
  page?: number;
  pageSize?: number;
}
```

---

## Componentes UI

### `FluxoCaixaKpiCards`

4 cards em grid `grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4`:
- **Saldo (Período)**: valor neutro, variação vs. período anterior
- **Entradas**: valor verde
- **Saídas**: valor vermelho
- **Margem**: percentual, cor condicional (verde ≥ 0, vermelho < 0)

Exibe skeleton `animate-pulse` durante loading.

### `ResumoTable`

Tabela com colunas: Período | Entradas | Saídas | Saldo

- Entradas em verde, Saídas em vermelho
- Responsivo: no mobile mantém tabela (poucas colunas)
- Label varia conforme `groupBy` (dia, semana ou mês)

### `MovimentacoesRecentes`

- Exibe as últimas **6** movimentações (sem paginação)
- Busca via `useMovimentacoes` com `pageSize=6`
- Badge de tipo: `↗ Entrada` (verde) | `↙ Saída` (vermelho)
- Badge de categoria: cor por categoria (Receita=verde, Estoque=amarelo, Despesa Fixa=cinza, Marketing=roxo, Manutenção=laranja, Serviços=azul)
- Botão "Ver todas" → link para `/fluxo-caixa/movimentacoes`
- Mobile: cards compactos (descrição + data/categoria + valor + badge tipo)

### `MovimentacoesTable`

Usada na página `/movimentacoes`:
- Filtros inline: toggle **Todos / Entradas / Saídas** + dropdown **Categoria**
- Totalizador: entradas filtradas, saídas filtradas, saldo, total de registros
- Tabela desktop: Data | Descrição | Categoria | Tipo | Valor
- Mobile: cards (descrição + data/categoria à esquerda, valor + badge à direita)
- Paginação: 20 por página, com controles Anterior / Próximo
- Touch targets: `min-h-[44px]` em todos os botões

---

## Navegação (sidebar)

Em `components/lumy/dashboard-shell.tsx`, adicionar ao array `financeNavItems`:

```typescript
{ href: "/fluxo-caixa", label: "Fluxo de Caixa", icon: ArrowLeftRight }
```

Ordem final: Vendas → Pagamentos → **Fluxo de Caixa** → Despesas → Vales

Ícone: `ArrowLeftRight` do `lucide-react` (representa entradas e saídas).

---

## Responsividade (obrigatório — AGENTS.md)

| Breakpoint | Comportamento |
|-----------|---------------|
| Mobile 320px | KPI grid 2×2, cards de movimentações, sem tabela |
| Tablet 768px | KPI grid 2×2 ou 4×1, tabela aparece |
| Desktop 1024px+ | KPI grid 4×1, tabela completa, resumo lado a lado |

- Touch targets mínimos: `min-h-[44px]`
- Sem overflow horizontal
- Filtros inline colapsam em dropdown no mobile se necessário

---

## Autenticação e autorização

Padrão idêntico aos demais módulos financeiros:

1. `createServerClient().auth.getUser()` → valida sessão
2. `createServiceRoleClient().from('profiles').select('role, salon_id')` → busca perfil
3. `ALLOWED_ROLES = ['admin', 'receptionist']`
4. Todas as queries filtradas por `salon_id`

---

## Fora de escopo

- Export CSV (não solicitado)
- Gráficos de linha/barra (não está no mockup aprovado)
- Vales como movimentação de saída
- Comissões de colaboradores
