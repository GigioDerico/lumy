# Tasks — Mobile PWA (Funcionárias)

Ordem de execução, dependências e definição de pronto. Granularidade: 1 task ≈ 0,5–1 dia.

Legenda: `[ ]` pendente · `(P0/P1/P2)` prioridade · `→ T-xx` depende de · `⚠️` bloqueia se decisão pendente.

---

## Bloco 0 — Pré-requisitos & decisões

- [x] **T-00.1 (P0)** ~~Bottom nav~~ → **4 abas** (Comandas, Agenda, Ganhos, Perfil) — D-04
- [x] **T-00.2 (P0)** ~~Visibilidade de comandas~~ → **Todas do salão** — D-14
- [x] **T-00.3 (P0)** ~~"Ganho"~~ → **Comissão líquida** — D-13. Padrão de valor (centavos/decimal) será confirmado em T-08.1 lendo o schema vigente
- [x] **T-00.4 (P0)** Auditoria RLS concluída — ver [`checklists/rls-audit-findings.md`](./checklists/rls-audit-findings.md). Sem migração nova; estratégia = service role + filtragem manual
- [ ] **T-00.5 (P0)** Verificar população de `employees.user_id` no banco — SQL pronto em `rls-audit-findings.md` §"Ações decorrentes". **Requer execução por usuário com acesso ao Supabase**
- [ ] **T-00.6 (P1)** Adicionar feature flag `NEXT_PUBLIC_MOBILE_PWA_ENABLED` em `.env.example` e middleware → **deferido para T-01.7** (mesmo arquivo de middleware é tocado lá; evita 2 commits)
- [x] **T-00.7 (P1)** Branch `050-mobile-pwa-funcionarias` criada a partir de `staging`

## Bloco 1 — Fundação PWA

- [ ] **T-01.1 (P0)** Instalar `next-pwa` (ou `@ducanh2912/next-pwa`/`serwist` para Next 16) — **deferido**: validar fundação primeiro, adicionar offline depois sem bloquear demais blocos
- [x] **T-01.2 (P0)** `public/manifest.json` criado (start_url `/mobile`, scope `/mobile/`, theme `#6F2D5C`)
- [ ] **T-01.3 (P0)** Gerar ícones PWA reais (192/512, any + maskable) — **placeholder**: manifest aponta para `/icons/icon-*.png` que ainda não existem; criar a partir do logo Lumy (precisa de design)
- [ ] **T-01.4 (P1)** Splash screens iOS (apple-touch-startup-image)
- [ ] **T-01.5 (P0)** Configurar estratégias Workbox — depende de T-01.1
- [x] **T-01.6 (P0)** `app/mobile/layout.tsx` criado com viewport, theme-color, manifest link, max-width 480px, fonte Inter herdada do root
- [x] **T-01.7 (P0)** Middleware (`lib/supabase/middleware.ts`) atualizado: rotas `/mobile/login` e `/mobile/forgot-password` tratadas como auth routes; redirect para `/mobile/login` quando sem sessão em `/mobile/*`; redirect para `/mobile/comandas` após login mobile
- [ ] **T-01.8 (P2)** Componente `<InstallPrompt>` (escuta `beforeinstallprompt`)

**Adicional**: `app/mobile/page.tsx` redireciona para `/mobile/comandas`. Página placeholder em `app/mobile/comandas/page.tsx` permite validar a rota end-to-end.

## Bloco 2 — Layout autenticado & componentes base

- [ ] **T-02.1 (P0)** `app/mobile/(app)/layout.tsx`: redirect server-side se sem sessão; carrega dados base (employee logada)
- [ ] **T-02.2 (P0)** `<MobileHeader>` com título dinâmico, botão voltar opcional, ação à direita
- [ ] **T-02.3 (P0)** `<BottomNav>` com **4 abas**: Comandas / Agenda / Ganhos / Perfil
- [ ] **T-02.4 (P0)** Safe-area iOS (CSS `env(safe-area-inset-*)`)
- [ ] **T-02.5 (P1)** `<EmptyState>`, `<OfflineBanner>`, `<KpiPill>` (componentes compartilhados)
- [ ] **T-02.6 (P1)** Helper `lib/mobile/auth.ts`: `getCurrentEmployee()` (auth.uid → employees.id)

## Bloco 3 — Login mobile

- [ ] **T-03.1 (P0)** `app/mobile/(auth)/login/page.tsx` com layout do protótipo (logo, "Bem-vinda de volta", email/senha)
- [ ] **T-03.2 (P0)** Reusar Server Action de login do admin
- [ ] **T-03.3 (P0)** Tratar `?reason=unauthorized` exibindo mensagem
- [ ] **T-03.4 (P1)** Link "Esqueci a senha" → reusar fluxo do admin

## Bloco 4 — Comandas (lista + filtros + KPIs)

→ T-02.*

- [ ] **T-04.1 (P0)** `app/mobile/(app)/comandas/page.tsx` (RSC) — fetch via `/api/comandas/board` ou query compartilhada
- [ ] **T-04.2 (P0)** `<ComandaCard>` (avatar iniciais, nome, horário, qtd serviços, badges, valor, barra de progresso)
- [ ] **T-04.3 (P0)** Header com 3 KPIs (Abertas / Em atendimento / Em aberto R$)
- [ ] **T-04.4 (P0)** Chips de filtro (Todas / Em atendimento / Aguardando) — state client
- [ ] **T-04.5 (P1)** Pull-to-refresh
- [ ] **T-04.6 (P1)** Estado vazio + erro de rede

## Bloco 5 — Comanda detalhe + ações

→ T-04

- [ ] **T-05.1 (P0)** `app/mobile/(app)/comandas/[id]/page.tsx` — header com cliente, status, valor total
- [ ] **T-05.2 (P0)** Lista de itens da comanda com status individual
- [ ] **T-05.3 (P0)** Sheet "Adicionar serviço" com busca + categorias (Promoções, Mais realizados) — usar `<Sheet>`
- [ ] **T-05.4 (P0)** Ação "Marcar como realizado" no item — `PATCH /api/comandas/[id]/items/[itemId]`
- [ ] **T-05.5 (P1)** Ação "Fechar comanda" — reusa fluxo desktop (atenção a pagamento; pode precisar deeplink para desktop ou nova UI mobile — confirmar escopo)

## Bloco 6 — Nova comanda manual

→ T-04

- [ ] **T-06.1 (P0)** Rota `/mobile/comandas/nova` ou Sheet a partir de `+ Nova`
- [ ] **T-06.2 (P0)** Form: cliente (busca/autocomplete), serviços (multi-select), profissional (default = funcionária logada)
- [ ] **T-06.3 (P0)** Submit via `POST /api/comandas` existente
- [ ] **T-06.4 (P1)** Validação Zod e mensagens de erro inline

## Bloco 7 — Agenda

→ T-02.*

- [ ] **T-07.1 (P0)** Endpoint `GET /api/mobile/agenda?date=` (contrato em plan §4)
- [ ] **T-07.2 (P0)** Testes unit + RLS para o endpoint
- [ ] **T-07.3 (P0)** `app/mobile/(app)/agenda/page.tsx` — lista cronológica do dia
- [ ] **T-07.4 (P0)** Navegação entre dias (botões < > + swipe)
- [ ] **T-07.5 (P1)** Item: badge de status + botão "Criar Comanda" quando confirmado e sem comanda
- [ ] **T-07.6 (P1)** Estado vazio "Sem atendimentos para este dia"

## Bloco 8 — Meus Ganhos

→ T-02.*

- [ ] **T-08.1 (P0)** Definir query SQL agregada (avaliar RPC vs query inline) — depende de T-00.3
- [ ] **T-08.2 (P0)** Endpoint `GET /api/mobile/ganhos?period=` (contrato em plan §4)
- [ ] **T-08.3 (P0)** Testes unit + RLS
- [ ] **T-08.4 (P0)** `app/mobile/(app)/ganhos/page.tsx` — toggle período, header com total
- [ ] **T-08.5 (P0)** Mini-gráfico de barras Seg–Dom em SVG/CSS (sem lib)
- [ ] **T-08.6 (P1)** 3 KPIs: atendimentos, ticket médio, maior serviço
- [ ] **T-08.7 (P1)** Lista "Detalhamento" por dia (acordeão nativo `<details>`)
- [ ] **T-08.8 (P1)** Estado vazio

## Bloco 9 — Perfil

→ T-02.*

- [ ] **T-09.1 (P0)** `app/mobile/(app)/perfil/page.tsx` (RSC) — dados de `employees`
- [ ] **T-09.2 (P0)** Lista "Configurações" (Notificações placeholder, Privacidade, Sobre)
- [ ] **T-09.3 (P0)** Botão "Sair da conta" com confirmação → Server Action de logout

## Bloco 10 — Polish, performance, testes

- [ ] **T-10.1 (P0)** Auditoria de bundle (`@next/bundle-analyzer`) — garantir ≤ 150KB gzip em `/mobile/comandas`
- [ ] **T-10.2 (P0)** Lighthouse mobile em CI ou local: PWA ≥ 90, Perf ≥ 80, A11y ≥ 95
- [ ] **T-10.3 (P0)** Suite E2E Playwright (login → comandas → nova → agenda → ganhos → perfil → logout)
- [ ] **T-10.4 (P0)** Checklist de responsividade aprovado (320/360/414/768/1024)
- [ ] **T-10.5 (P0)** Smoke test manual iOS Safari + Chrome Android
- [ ] **T-10.6 (P1)** Banner offline real (detecta `navigator.onLine`)
- [ ] **T-10.7 (P2)** Telemetria mínima (D-11)

## Bloco 11 — Rollout

- [ ] **T-11.1 (P0)** Documentar onboarding de instalação (PDF ou tela `/mobile/sobre`) — passos iOS e Android
- [ ] **T-11.2 (P0)** Habilitar feature flag para salão piloto
- [ ] **T-11.3 (P1)** Coletar feedback 1 semana
- [ ] **T-11.4 (P1)** Habilitar geral

---

## Caminho crítico (P0 mínimo)

T-00.1..5 → T-01.1..7 → T-02.1..4 → T-03.1..3 → T-04.1..4 → T-05.1..4 → T-07.1..3 → T-08.1..4 → T-09.1..3 → T-10.1..5 → T-11.1..2

≈ 35 tasks P0. Tasks P1/P2 podem entrar pós-piloto se houver pressão de cronograma.
