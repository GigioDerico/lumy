# Research: Dashboard Metrics

**Branch**: `004-dashboard-metrics` | **Date**: 2026-04-20

## 1. Padrão de Route Handler com Auth no projeto

**Decision**: Usar Route Handler em `app/api/dashboard/metrics/route.ts`.

**Rationale**: A constitution permite Route Handlers para "endpoints que exigem cabeçalhos HTTP específicos". Este endpoint é REST GET com JWT — acessível por React Query no client. Server Actions são para mutações; Server Components fazem fetch direto (sem contrato JSON público). O spec define explicitamente `GET /api/dashboard/metrics`, o que exige um Route Handler.

**Pattern do projeto**: `lib/supabase/server.ts` expõe `createServerClient()` (auth) e `createServiceRoleClient()` (bypass RLS). O Route Handler deve:
1. Verificar sessão via `createServerClient()` — lê cookies da request.
2. Buscar perfil e verificar `role === 'admin'` via `createServiceRoleClient()` — queries de agregação contornam RLS com filtro explícito de `salon_id`.

**Alternatives considered**: Server Component com fetch direto — descartado pois o spec define contrato REST JSON público; React Query no client exige Route Handler para refresh sem reload de página.

---

## 2. Timezone UTC-3 em PostgreSQL

**Decision**: Usar `AT TIME ZONE 'America/Sao_Paulo'` nas queries SQL.

**Rationale**: Datas são armazenadas em UTC (obrigação da constitution). Para calcular "hoje/semana/mês" em horário de Brasília, o SQL converte com `timezone('America/Sao_Paulo', coluna)`. `America/Sao_Paulo` respeita horário de verão (quando vigente); `UTC-3` fixo não respeita. Para um SaaS BR, a timezone de Brasília é mais correta.

```sql
-- Padrão para filtro de "hoje" em horário de Brasília
WHERE DATE(timezone('America/Sao_Paulo', coluna_utc)) = CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo'
```

**Alternatives considered**: Offset `-03:00` fixo — descartado pois não trata horário de verão. Conversão no JS — descartado pois as queries SQL precisam fazer o GROUP/COUNT correto.

---

## 3. Execução paralela e tratamento de falha total

**Decision**: `Promise.all([...queries])` — qualquer rejeição propaga erro imediato; o handler retorna 500 sem dados parciais.

**Rationale**: A clarificação Q1 definiu "falha total". `Promise.all` é a semântica correta: rejeita na primeira query que falhar. O handler tem um único `try/catch` ao redor do `await Promise.all(...)`.

```typescript
const [totalSales, totalRevenue, ...] = await Promise.all([
  queryTotalSales(client, salonId),
  queryTotalRevenue(client, salonId),
  // ...
]);
```

**Alternatives considered**: `Promise.allSettled` + campos nulos — descartado pela decisão de clarificação.

---

## 4. Top 10 serviços — query pattern

**Decision**: `ORDER BY count DESC LIMIT 10` na query de `top_services`.

**Rationale**: A clarificação Q2+Q3 definiu ordenação por `count` decrescente, limite de 10. A query precisa fazer JOIN entre `appointments` e `services` para agregar por serviço e calcular receita via `cashier_tickets`.

```sql
SELECT 
  s.id,
  s.name,
  COUNT(a.id) AS count,
  COALESCE(SUM(ct.total_amount), 0) AS revenue_cents
FROM services s
JOIN appointments a ON a.service_id = s.id
LEFT JOIN cashier_tickets ct ON ct.appointment_id = a.id AND ct.is_paid = true AND ct.deleted_at IS NULL
WHERE a.status = 'Finalizado'
  AND a.deleted_at IS NULL
  AND s.salon_id = $1
GROUP BY s.id, s.name
ORDER BY count DESC
LIMIT 10
```

**Alternatives considered**: Query separada para receita — descartado pois LEFT JOIN agrega tudo em uma passagem.

---

## 5. Valores monetários: centavos vs. reais

**Decision**: Armazenar em centavos (integer) no banco; retornar como `number` em reais (dividir por 100) na resposta JSON.

**Rationale**: Constitution proíbe float para dinheiro no banco. O contrato JSON do spec mostra valores como `15908.00` (em reais). A conversão ocorre no Route Handler antes de serializar a resposta. Todos os campos de receita na resposta são `number` (reais, 2 casas decimais via `/100`).

---

## 6. Multi-tenancy: filtro explícito de salon_id

**Decision**: Todas as queries passam `salon_id` como parâmetro explícito, obtido do perfil do admin autenticado.

**Rationale**: Mesmo usando `createServiceRoleClient` (sem RLS), o filtro `WHERE salon_id = $salonId` é obrigatório. Isso garante isolamento e é auditável.

---

## 7. Tabelas dependentes (Funções #1–5, #9–19)

**Decision**: Este feature assume que as tabelas `appointments`, `cashier_tickets`, `services` e `customers` existem no schema Supabase antes do deploy. Não cria essas tabelas — elas são owned por outras features.

**Schema mínimo esperado** (documentado em `data-model.md`):

| Tabela | Colunas críticas para este endpoint |
|--------|-------------------------------------|
| `appointments` | `id`, `salon_id`, `service_id`, `status`, `scheduled_date`, `deleted_at` |
| `cashier_tickets` | `id`, `salon_id`, `appointment_id`, `total_amount` (integer, centavos), `is_paid`, `payment_method`, `close_time`, `deleted_at` |
| `services` | `id`, `salon_id`, `name`, `deleted_at` |
| `customers` | `id`, `salon_id`, `deleted_at` |

---

## 8. React Query + Route Handler no client

**Decision**: Hook `useDashboardMetrics()` usa `useQuery` para chamar o Route Handler. O dashboard page é um Server Component shell que renderiza um Client Component `<DashboardMetricsView>` (recebe dados via React Query).

**Pattern**:
```typescript
// features/dashboard/hooks/use-dashboard-metrics.ts
export function useDashboardMetrics() {
  return useQuery({
    queryKey: ['dashboard', 'metrics'],
    queryFn: () => fetch('/api/dashboard/metrics').then(r => {
      if (!r.ok) throw new Error('metrics_error');
      return r.json() as Promise<DashboardMetrics>;
    }),
    staleTime: 60_000, // 1 min
  });
}
```

**Stale time**: 1 minuto — dashboard de operações do dia; dados muito frescos não são críticos mas devem ser razoavelmente atuais.
