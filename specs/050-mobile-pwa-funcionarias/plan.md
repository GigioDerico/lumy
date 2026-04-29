# Implementation Plan — Mobile PWA (Funcionárias)

**Spec**: `spec.md` · **Research**: `research.md` · **Tasks**: `tasks.md`

> Este plano descreve a estratégia de implementação. **Nenhum código será escrito nesta fase** — apenas planejamento.

---

## 1. Stack & convenções

- **Framework**: Next.js 15 (mesmo app), App Router, RSC por default
- **Auth**: Supabase Auth via `@supabase/ssr` (cookies httpOnly, já configurado)
- **Estilo**: Tailwind + tokens do `lumy-design-system/project/colors_and_type.css`
- **Tipos**: `database.types.ts` gerado pelo Supabase CLI (já existe)
- **PWA**: `next-pwa` (Workbox) com scope `/mobile/`
- **State client-side**: Server Components + Server Actions; `useState` local. **Sem Redux/Zustand** — o app é majoritariamente leitura
- **Forms**: React Hook Form + Zod (padrão do projeto)
- **Datas**: `date-fns` + tz `America/Sao_Paulo` (já é convenção)

## 2. Arquitetura de rotas

```
/mobile                  → redireciona para /mobile/comandas (ou /mobile/login se sem sessão)
/mobile/login                 → form mobile, mesmo Server Action do admin
/mobile/comandas              → lista + KPIs + filtros (default home)
/mobile/comandas/nova         → modal/route para nova comanda
/mobile/comandas/[id]         → detalhe + ações
/mobile/agenda                → agenda do dia (default = hoje)
/mobile/agenda?date=...       → outro dia
/mobile/ganhos                → ?period=week (default) | month
/mobile/perfil                → dados + logout
```

**Layouts**:
- `app/mobile/layout.tsx`: `<html>` lang pt-BR, viewport meta, theme-color, fontes, manifest link
- `app/mobile/(app)/layout.tsx`: bottom nav fixa, header dinâmico, safe-area iOS, redirect se sem sessão/role

## 3. Camadas

```
┌──────────────────────────────────────────────────────┐
│ UI mobile (app/mobile/*) — RSC + client components leves  │
├──────────────────────────────────────────────────────┤
│ Componentes mobile (components/mobile/*)              │
│  + componentes do DS (components/ui/*)                │
├──────────────────────────────────────────────────────┤
│ Server Actions (auth, mutações)                       │
│  + Endpoints REST                                     │
│   ├─ Reusados: app/api/comandas/*, /appointments/*   │
│   └─ Novos:    app/api/mobile/agenda                 │
│                app/api/mobile/ganhos                  │
├──────────────────────────────────────────────────────┤
│ Supabase (mesmo BD, mesmas RLS, RPCs existentes)      │
└──────────────────────────────────────────────────────┘
```

## 4. Endpoints novos (contratos)

### `GET /api/mobile/agenda?date=YYYY-MM-DD`
Filtra `appointments` da funcionária logada (resolvendo `auth.uid()` → `employees.id`) na data informada (default: hoje em America/Sao_Paulo).

```ts
Response 200: {
  date: string                  // YYYY-MM-DD
  employee: { id: string, name: string }
  items: Array<{
    id: string
    starts_at: string           // ISO
    ends_at: string             // ISO
    status: 'pending' | 'confirmed' | 'completed' | 'canceled'
    customer: { id: string, name: string }
    service: { id: string, name: string, duration_min: number, price: number }
    has_comanda: boolean
    comanda_id: string | null
  }>
}
Response 401: sem sessão
Response 403: sessão sem role permitida
Response 404: funcionária sem employees.user_id mapeado
```

### `GET /api/mobile/ganhos?period=week|month`
Agrega comissões/serviços realizados pela funcionária no período.

```ts
Response 200: {
  period: 'week' | 'month'
  range: { from: string, to: string }   // ISO
  total: number                          // R$ em centavos OU decimal — confirmar padrão do projeto
  attendances: number
  ticket_medio: number
  top_servico: { id: string, name: string, count: number } | null
  by_day: Array<{
    date: string                         // YYYY-MM-DD
    attendances: number
    total: number
  }>
}
```

**Nota**: ambos os endpoints **só consultam** dados que a funcionária já vê hoje no admin (via RLS). Nenhuma escalada de privilégio.

## 5. Fluxos principais

### 5.1 Login
1. `/mobile/login` renderiza form mobile
2. Submit → Server Action existente
3. Sucesso → redirect para `/mobile/comandas`
4. Falha → erro inline

### 5.2 Comandas — lista
1. `/mobile/comandas/page.tsx` (RSC) chama `GET /api/comandas/board?view=mobile-day` (ou função compartilhada de query)
2. Renderiza KPIs + lista de cards
3. Filtros (chips) são state client-side, não refazem fetch (filtra em memória)
4. Pull-to-refresh via `router.refresh()` em listener de gesture

### 5.3 Comandas — detalhe
1. `/mobile/comandas/[id]` carrega via RSC
2. Ações (adicionar serviço, marcar realizado, fechar) usam Server Actions ou as rotas REST existentes
3. Modal "Adicionar serviço" usa `<Sheet>` mobile com busca de serviços (`GET /api/services`)

### 5.4 Agenda
1. `/mobile/agenda` lê `?date` (default hoje TZ São Paulo)
2. Chama `GET /api/mobile/agenda?date=...`
3. Swipe entre dias = `router.push('/mobile/agenda?date=...')`
4. Botão "Criar Comanda" em item confirmado → `POST /api/comandas/from-appointment` → redirect para `/mobile/comandas/[id]`

### 5.5 Ganhos
1. `/mobile/ganhos?period=week` (default)
2. RSC chama `GET /api/mobile/ganhos`
3. Toggle Semana/Mês = navegação por query string (sem JS state)
4. Lista de detalhamento por dia: cada card é um `<details>` (acordeão nativo, zero JS)

### 5.6 Perfil
1. `/mobile/perfil` lê `employees` da funcionária via RSC
2. Logout = Server Action existente; redirect para `/mobile/login`

## 6. PWA — passos

1. Instalar e configurar `next-pwa`
2. Criar `public/manifest.json` (ver D-07 em research)
3. Gerar ícones (192/512, any + maskable) usando o logo do DS
4. `app/mobile/layout.tsx`: `<link rel="manifest">`, `theme-color`, `apple-touch-icon`
5. Service Worker com estratégias da D-05
6. Componente `<InstallPrompt>` que escuta `beforeinstallprompt` e mostra CTA discreto na home

## 7. Responsividade

Gate obrigatório do projeto. Para cada tela:

- 320px (iPhone SE) — sem overflow horizontal
- 360px / 414px — viewport real dos celulares
- 768px (tablet portrait) — layout ainda mobile, mas pode crescer espaços
- 1024px+ — quando acessado por desktop, layout fica centralizado e com largura máxima de ~480px (frame mobile centralizado, semelhante ao protótipo)

Touch targets ≥ 44×44px verificados em CSS (botões, chips, ícones de nav).

Checklist por tela em `checklists/responsiveness.md`.

## 8. Dados — sem migração de schema

**Não há mudança de schema.** Apenas auditoria de RLS (D-10 em research) e, possivelmente:
- Index em `appointments(employee_id, starts_at)` se ainda não existir
- View ou RPC `mobile_ganhos_por_periodo(employee_id, from, to)` se a query agregada ficar pesada (avaliar com EXPLAIN antes de criar)

## 9. Testes

| Camada | Teste |
|---|---|
| Endpoints novos | Vitest/Jest unit + integration com BD de teste |
| RLS | Suite que tenta acessar dados de outra funcionária com auth fake — deve falhar |
| E2E | Playwright: login → ver comandas → criar comanda → ver agenda → trocar dia → ver ganhos → logout |
| Responsividade | Manual em viewports definidos + screenshot diff opcional |
| PWA | Lighthouse CI no CI (mobile, throttled) |

## 10. Deploy & rollout

- Mesmo deploy do Lumy (Vercel/único). Sem flags de ambiente.
- **Feature flag**: env `NEXT_PUBLIC_MOBILE_PWA_ENABLED=true`. Quando false, `/mobile/*` retorna 404. Permite merge incremental sem expor.
- Rollout: ativar para o salão piloto, observar 1 semana, ativar geral.

## 11. Decisões travadas (2026-04-29)

| # | Decisão | Resolução |
|---|---|---|
| 1 | Bottom nav | **4 abas** — Comandas, Agenda, Ganhos, Perfil (D-04) |
| 2 | Visibilidade de comandas | **Todas do salão** (D-14) — reusa `GET /api/comandas/board` sem variante |
| 3 | "Ganho" | **Comissão líquida** sobre comandas fechadas/pagas no período (D-13) |
| 4 | Auditoria RLS + `employees.user_id` | Confirmado para execução em T-00.4/5 |

## 11.1 Pendências remanescentes (não bloqueiam fundação)

- **Push notifications** — fora da MVP; documentar reserva de `vapid_subscriptions` se entrar na fase 2
- **Padrão de valor (centavos vs decimal)** — adotar o já vigente no módulo financeiro; confirmar **no início de T-08.1** (endpoint de ganhos) consultando o tipo de coluna real
- **"Top serviço"** — usando contagem por padrão; trocar para "maior valor" se produto preferir (ajuste pequeno na query)

## 12. Critério de pronto técnico

- [ ] Todas as rotas `/mobile/*` renderizam sem erro
- [ ] Lighthouse mobile: PWA ≥ 90, Perf ≥ 80, A11y ≥ 95, BP ≥ 95
- [ ] Bundle JS inicial `/mobile/comandas` ≤ 150KB gzip (verificado via bundle-analyzer)
- [ ] Suite E2E verde
- [ ] Auditoria RLS aprovada
- [ ] Checklist de responsividade aprovado
- [ ] Smoke test manual iOS Safari + Chrome Android

## 13. Estimativa

Aproximadamente 4 semanas-dev (1 dev full-time):

| Semana | Foco |
|---|---|
| 1 | Setup PWA + layout/nav + login + auditoria RLS |
| 2 | Comandas (lista + detalhe + nova) |
| 3 | Agenda + Ganhos (com endpoints novos) |
| 4 | Perfil + offline + polish + testes + Lighthouse |
