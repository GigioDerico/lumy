# Research & Decisions — Mobile PWA

Documento técnico de apoio ao `plan.md`. Registra decisões arquiteturais, mapeamento de reuso de backend e alternativas consideradas.

---

## D-01 · Hospedagem da PWA

**Decisão**: PWA mora **dentro do mesmo Next.js do Lumy**, sob o segmento de rota `/mobile`.

**Alternativas descartadas**:
- App Next.js separado em monorepo (custo de extrair `@lumy/shared` não compensa hoje)
- SPA Vite + React separada (quebraria o requisito "reaproveitar backend ao máximo")

**Consequências**:
- Reuso de auth, RLS, helpers Supabase, design tokens, tipos `database.types.ts`, middleware
- Service Worker precisa de **scope `/mobile`** para não interceptar rotas do admin
- Manifest com `start_url: "/mobile"` e `scope: "/mobile/"`
- Code-splitting por rota é mandatório para o bundle mobile não puxar componentes pesados do dashboard

---

## D-02 · Estratégia de auth & redirect por role

**Decisão**: middleware (`middleware.ts`) detecta caminho `/mobile/*` e:
1. Sem sessão → redireciona para `/mobile/login`
2. Com sessão e role ∈ {`professional`, `admin`, `receptionist`} → permite
3. Com sessão e role inválida → redireciona para `/mobile/login?reason=unauthorized`

A rota `/login` existente do admin é preservada. `/mobile/login` é uma nova rota com layout mobile mas que chama o **mesmo Server Action de login**.

**Por que separar `/login` e `/mobile/login`**: layouts/CTA diferentes, mas mesma camada de auth — evita reescrever a lógica.

---

## D-03 · Mapeamento de endpoints (reuso vs novos)

| Funcionalidade mobile | Endpoint reusado | Endpoint novo necessário |
|---|---|---|
| Login | `app/(auth)/login` Server Action | — |
| Lista comandas em aberto | `GET /api/comandas/board` (já filtra por dia/semana) | Variante `?view=mobile-list` se a forma agregada do board pesar — avaliar (ver D-06) |
| Detalhe comanda | `GET /api/comandas/[id]` | — |
| Itens de comanda | `GET /api/comandas/[id]/items` (POST/PATCH/DELETE existem) | — |
| Mudar status comanda | `PATCH /api/comandas/[id]/status` | — |
| Criar comanda manual | `POST /api/comandas` | — |
| Criar a partir de agendamento | `POST /api/comandas/from-appointment` | — |
| Catálogo de serviços | `GET /api/services` | — |
| Agenda do dia (filtrada por funcionária logada) | `GET /api/appointments/today` | **Sim**: `GET /api/mobile/agenda?date=YYYY-MM-DD` (filtra por `employee_id` derivado do `auth.uid()`) |
| Serviços feitos hoje | `GET /api/staff/[id]/services-today` | — |
| Ganhos do período (semana/mês) | — | **Sim**: `GET /api/mobile/ganhos?period=week\|month` retorna `{ total, attendances, ticket_medio, top_servico, by_day[] }` |
| Dados de perfil | `GET /api/employees/[id]` | — |
| Logout | Server Action existente | — |

**Princípio**: criar endpoint novo apenas quando o agregado já existente forçaria o cliente mobile a baixar JSON grande ou fazer múltiplos round-trips. Toda nova rota fica sob `app/api/mobile/*` para clareza.

---

## D-04 · Estrutura da bottom nav ✅ travada

**Decisão final (2026-04-29)**: **4 abas** — `Comandas` (home), `Agenda`, `Ganhos`, `Perfil`.

Justificativa: Agenda e Ganhos são telas-chave de uso diário; 4 abas mantém todas a 1 toque de distância sem tab "Mais".

**Implicação de UI**: Em viewports a partir de 320px, cada slot da nav tem ~80px — confortável para ícone + label. Touch target ≥ 56px (acima do mínimo 44px).

---

## D-05 · Service Worker / offline

**Decisão**: usar `next-pwa` (Workbox por baixo).

- **Scope**: `/mobile/`
- **Estratégias**:
  - Shell HTML do `/mobile/*` → `NetworkFirst` com fallback para cache
  - Assets estáticos (`/_next/static/*`) → `CacheFirst` (já versionados)
  - APIs `GET /api/comandas/board`, `/api/mobile/agenda`, `/api/mobile/ganhos` → `StaleWhileRevalidate` (TTL 60s)
  - APIs mutadoras (`POST/PATCH/DELETE`) → **sem cache**; quando offline, falham com mensagem clara (sem fila offline na MVP)
- **Versionamento**: `skipWaiting + clientsClaim` para ativar SW novo no próximo carregamento

**Fila offline para mutações fica para fase 2** — aumentaria muito a complexidade (resolução de conflitos, IDs locais).

---

## D-06 · Performance budget mobile

| Métrica | Budget | Estratégia |
|---|---|---|
| JS inicial gzip em `/mobile/comandas` | ≤ 150KB | RSC para listas; client components apenas em interatividade |
| LCP em 3G | ≤ 2.5s | RSC streaming + skeleton; preload de fontes Inter (subset latin) |
| Imagens | `next/image` com `sizes` mobile | `<Avatar>` usando iniciais por padrão (sem foto na MVP) |
| Libs proibidas | `recharts`, `react-table`, libs de DnD | Para mini-gráficos de Ganhos, usar SVG inline ou CSS bars |

---

## D-07 · Manifest & instalação

```json
{
  "name": "Lumy",
  "short_name": "Lumy",
  "start_url": "/mobile",
  "scope": "/mobile/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#FAF7F5",
  "theme_color": "#6F2D5C",
  "icons": [...]
}
```

Ícones: 192, 512 (any + maskable). Splash screens iOS via `<link rel="apple-touch-startup-image">` por viewport.

---

## D-08 · Estrutura de pastas

```
app/
  mobile/
    layout.tsx                 # layout mobile (bottom nav, safe-area)
    (auth)/
      login/page.tsx
    (app)/
      layout.tsx               # layout autenticado, redireciona se sem sessão
      comandas/
        page.tsx               # lista
        [id]/page.tsx          # detalhe
        nova/page.tsx          # modal-route para criar
      agenda/page.tsx
      ganhos/page.tsx
      perfil/page.tsx
  api/
    mobile/
      agenda/route.ts
      ganhos/route.ts

components/
  mobile/
    BottomNav.tsx
    MobileHeader.tsx
    ComandaCard.tsx
    KpiPill.tsx
    DayBar.tsx
    EmptyState.tsx
    OfflineBanner.tsx

lib/
  mobile/
    auth.ts                    # helpers de role check + employee_id resolution
    pwa.ts                     # registro do SW, install prompt
```

---

## D-09 · Componentes do Design System aplicáveis

Reuso direto: `Button`, `Card`, `Badge`, `Input`, `Skeleton`, `Sheet` (bottom sheet), `Avatar`, `Separator`.

Adaptações mobile-first necessárias:
- `Tabs` → versão "chip filter" horizontal scrollável
- `Dialog` → preferir `Sheet` em mobile
- Tabela de comandas → `<Card>` empilhados (regra do projeto: tabela vira card no mobile)

---

## D-10 · RLS — auditoria pré-implementação ✅ executada

Auditoria das migrações `supabase/migrations/*` realizada em 2026-04-29. Resultado completo em [`checklists/rls-audit-findings.md`](./checklists/rls-audit-findings.md).

**Resumo dos achados**:
1. ✅ `employees.user_id` existe (mig 022) com unique index (mig 026)
2. ✅ `cashier_tickets`/`cashier_ticket_items` têm RLS por `salon_id` via `profiles` (mig 049)
3. ✅ Roles fixos: `admin | professional | receptionist` (mig 001) — **role correto é `professional`, não `colaboradora`**
4. ⚠️ `appointments` e `employees` têm RLS habilitada **mas sem policies** — pattern do projeto é **rotas API com service role + filtragem manual**
5. ✅ Prefixo `/mobile/*` já reservado em `lib/supabase/middleware.ts:35`

**Decisão decorrente**: endpoints `/api/mobile/*` usarão **service role** + helper que resolve `auth.uid()` → `profiles.salon_id` → `employees.id` → filtro manual no código. **Sem migração SQL nova** para RLS.

---

## D-11 · Telemetria mínima

- Log de evento `mobile_pwa_installed` quando `beforeinstallprompt` é aceito
- Log de erro 5xx por rota `/api/mobile/*` no Sentry (se já configurado; senão, console + tabela `errors`)
- Sem analytics de produto na MVP

---

## D-13 · Definição de "Ganho" ✅ travada

**Decisão final (2026-04-29)**: **comissão líquida** da funcionária.

- Fonte primária: tabela/RPC de comissões já usada pelo módulo financeiro do admin (`/api/finance/employee-commissions` ou tabela equivalente — confirmar nome exato no início da T-08.1)
- Apenas itens de comandas com status **fechada/paga** no período entram no cálculo
- Filtros: `employee_id = current employee`, `paid_at` ou `closed_at` ∈ período
- Padrão de valor: seguir o já vigente no módulo financeiro (centavos `int` ou `numeric` decimal). Validar e padronizar nos endpoints novos durante T-08.1
- "Top serviço" = serviço com maior **contagem** no período (não o de maior valor — confirma com produto se preferir o oposto)

## D-14 · Comandas — escopo de visibilidade ✅ travada

**Decisão final (2026-04-29)**: a funcionária vê **todas as comandas em aberto do salão**, não apenas as próprias.

Implicação:
- O endpoint `GET /api/comandas/board` já entrega isso por `salon_id` (RLS do salão) — **não precisa criar variante mobile**
- Não há filtro adicional client-side por funcionária na MVP (pode ser adicionado pós-piloto se for pedido)

## D-12 · Riscos & mitigações

| Risco | Mitigação |
|---|---|
| `employees.user_id` não populado | Migração de seed antes do launch; tela de erro clara se faltar |
| iOS Safari não suporta tudo de PWA (sem push, install via "Adicionar à Tela de Início") | Documentar onboarding com prints; push fica fora da MVP |
| Bundle do admin vazar para `/mobile` | Auditoria via `next build` + `@next/bundle-analyzer` ao final |
| Sessão Supabase expirar no meio do uso | Refresh automático via `@supabase/ssr`; toast "Sessão expirada" + redirect para login |
| Funcionária com role `admin` confunde-se vendo `/mobile` em mobile | Banner "Você está usando a versão profissional" + link para versão completa |
