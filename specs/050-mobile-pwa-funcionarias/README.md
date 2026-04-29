# 050 · Mobile PWA (Funcionárias)

Pasta de planejamento da feature. **Nenhum código foi escrito ainda** — apenas planejamento.

## Documentos

| Arquivo | Para que serve |
|---|---|
| [`spec.md`](./spec.md) | Especificação funcional: user stories, escopo, NFRs, critérios de aceitação |
| [`research.md`](./research.md) | Decisões arquiteturais (D-01..D-12), mapa de reuso de endpoints, riscos |
| [`plan.md`](./plan.md) | Plano técnico: rotas, camadas, contratos de endpoints novos, fluxos, deploy |
| [`tasks.md`](./tasks.md) | Tasks ordenadas por bloco com prioridades e dependências |
| [`quickstart.md`](./quickstart.md) | Roteiro de smoke test ponta-a-ponta |
| [`checklists/responsiveness.md`](./checklists/responsiveness.md) | Gate obrigatório de responsividade (320/360/414/768/1024) |
| [`checklists/reuse.md`](./checklists/reuse.md) | Auditoria de reuso de backend e RLS |

## TL;DR

- **O quê**: PWA mobile-first para funcionárias com Comandas, Agenda, Ganhos e Perfil
- **Onde**: dentro do mesmo Next.js do Lumy, sob o segmento `/mobile`
- **Como**: RSC + Supabase Auth + RLS, reaproveitando 80%+ dos endpoints
- **Novidades**: 2 endpoints novos (`/api/mobile/agenda`, `/api/mobile/ganhos`) + Service Worker + Manifest
- **Estimativa**: ~4 semanas-dev
- **Branch sugerida**: `050-mobile-pwa-funcionarias` a partir de `staging`

## Decisões de produto travadas (2026-04-29)

| # | Decisão | Resolução |
|---|---|---|
| 1 | Bottom nav | **4 abas**: Comandas, Agenda, Ganhos, Perfil |
| 2 | Visibilidade de comandas | **Todas do salão** (não só as próprias) |
| 3 | "Ganho" | **Comissão líquida** sobre comandas fechadas/pagas |
| 4 | Auditoria RLS + `employees.user_id` | A executar em T-00.4/5 antes do Bloco 1 |

## Próximo passo

Iniciar pelo **Bloco 0** (T-00.4 auditoria RLS, T-00.5 seed `user_id`, T-00.6/7 flag e branch) e em seguida o **Bloco 1 — Fundação PWA** em [`tasks.md`](./tasks.md).
