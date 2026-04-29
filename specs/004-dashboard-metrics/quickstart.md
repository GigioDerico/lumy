# Quickstart: Dashboard Metrics

**Branch**: `004-dashboard-metrics`

## Pré-requisitos

Antes de implementar este feature, confirme que existem no banco:
- Tabela `public.appointments` com colunas: `id`, `salon_id`, `service_id`, `status`, `scheduled_date`, `deleted_at`
- Tabela `public.cashier_tickets` com colunas: `id`, `salon_id`, `appointment_id`, `total_amount` (integer, centavos), `is_paid`, `payment_method`, `close_time`, `deleted_at`
- Tabela `public.services` com colunas: `id`, `salon_id`, `name`, `deleted_at`
- Tabela `public.customers` com colunas: `id`, `salon_id`, `deleted_at`

## Arquivos a criar

```
app/
└── api/
    └── dashboard/
        └── metrics/
            └── route.ts           ← Route Handler GET

features/
└── dashboard/
    ├── index.ts                   ← Interface pública da feature
    ├── types.ts                   ← DashboardMetrics, TopService, etc.
    ├── hooks/
    │   └── use-dashboard-metrics.ts  ← useQuery hook
    └── components/
        ├── kpi-card.tsx           ← Card genérico de KPI
        ├── metrics-grid.tsx       ← Grid de 4 KPIs principais
        ├── top-services-table.tsx ← Top 10 serviços
        ├── appointments-summary.tsx ← Resumo de agendamentos do dia
        └── revenue-by-method.tsx  ← Receita por método de pagamento
```

## Arquivo a atualizar

```
app/(dashboard)/dashboard/page.tsx  ← Substituir mock data pelo <DashboardMetricsView>
```

## Ordem de implementação

1. `features/dashboard/types.ts` — tipos TypeScript
2. `app/api/dashboard/metrics/route.ts` — Route Handler com queries paralelas
3. `features/dashboard/hooks/use-dashboard-metrics.ts` — React Query hook
4. `features/dashboard/components/kpi-card.tsx` — componente base
5. `features/dashboard/components/metrics-grid.tsx` — grid de KPIs
6. `features/dashboard/components/top-services-table.tsx`
7. `features/dashboard/components/appointments-summary.tsx`
8. `features/dashboard/components/revenue-by-method.tsx`
9. `features/dashboard/index.ts` — exports públicos
10. `app/(dashboard)/dashboard/page.tsx` — integrar tudo

## Verificação rápida

```bash
# Rodar dev
npm run dev

# Testar o endpoint com usuário admin autenticado
curl -s http://localhost:3000/api/dashboard/metrics \
  -H "Cookie: <cookie_de_sessao_admin>" | jq .

# Testar 403 com usuário não-admin
curl -s http://localhost:3000/api/dashboard/metrics \
  -H "Cookie: <cookie_de_sessao_profissional>" | jq .

# Testar 401 sem auth
curl -s http://localhost:3000/api/dashboard/metrics | jq .
```

## Design tokens obrigatórios (Lumy Design System)

| Uso | Token |
|-----|-------|
| Background KPI card | `bg-card` (white) sobre `bg-muted/30` (cream) |
| Border | `border-border/60` |
| Radius | `rounded-2xl` para cards, `rounded-full` para badges |
| Sombra | `shadow-sm`, hover → `shadow-md` |
| Cor primária (ícones, destaques) | `text-primary` / `bg-primary/10` |
| Valores financeiros positivos | `text-[#16A34A]` (emerald) |
| Tendência positiva | `ArrowUpRight` (Lucide) |
| Receita (ícone) | `Receipt` (Lucide) |
| Clientes (ícone) | `Users` (Lucide) |
| Serviços (ícone) | `Scissors` (Lucide) |
| Agendamentos (ícone) | `Calendar` (Lucide) |
| Método pagamento — cartão | `CreditCard` (Lucide) |
| Método pagamento — fluxo | `TrendingUp` (Lucide) |
| Typography KPI valor | `text-3xl font-semibold tracking-tight` |
| Typography label | `text-sm text-muted-foreground` |

## Loading state

Usar `skeleton` (shadcn/ui) nos cards enquanto `isLoading === true`. Estrutura: mesmo layout da grid com blocos cinzas animados. Não usar spinners centralizados — o skeleton mantém o layout estável.

## Error state

Se `isError === true`, mostrar um único banner de erro inline (não toast) com mensagem em pt-BR e botão "Tentar novamente" que chama `refetch()`. Não exibir dados parciais.
