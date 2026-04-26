# Implementation Plan: Unificação da Tela de Comandas

**Branch**: `046-unificar-comandas` | **Date**: 2026-04-26 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `specs/046-unificar-comandas/spec.md`

## Summary

Substituir os menus separados "Recepção" e "Comandas" por uma única tela unificada chamada **Comandas**, com 4 KPIs (Abertas, Em Atendimento, Fechadas, Faturamento), quadro kanban semanal com drag-and-drop, e fluxo de criação de comanda manual ou via agendamento. A tabela `cashier_tickets` já possui todas as colunas necessárias — nenhuma alteração de schema estrutural é necessária além de uma nova função RPC para o board.

## Technical Context

**Language/Version**: TypeScript 5.x (strict)
**Primary Dependencies**: Next.js 15 App Router, Tailwind CSS, shadcn/ui (Nova), React Query (TanStack), react-hook-form, Zod, @dnd-kit/core (a instalar se ausente), date-fns-tz
**Storage**: Supabase Postgres — tabela `cashier_tickets` (existente)
**Testing**: Validação manual + testes RLS obrigatórios no PR
**Target Platform**: Web (dashboard desktop-first, responsivo até 320px)
**Project Type**: Web application (Next.js dashboard)
**Performance Goals**: KPIs atualizados com defasagem máxima de 30s (React Query staleTime); LCP < 2,5s (Constitution §IV)
**Constraints**: Sem `any` implícito; dinheiro em centavos; datas UTC; Server Actions para mutações; imports entre features via `index.ts`
**Scale/Scope**: Feature única — 1 nova rota, 1 nova função RPC, ~10 novos componentes, 5 Server Actions

## Constitution Check

- [x] **Arquitetura**: Stack usa Next.js App Router, TypeScript strict, Tailwind + shadcn, Supabase, React Query e Zod ✅
- [x] **Multi-Tenancy**: `cashier_tickets` já tem `salon_id` NOT NULL + RLS habilitado; testes de RLS incluídos no PR ✅
- [x] **Qualidade**: Sem `any` implícito; formulários com react-hook-form + zod; valores monetários em centavos (`total_amount integer`); datas em UTC ✅
- [x] **Segurança**: Nenhuma chave de API de terceiros envolvida; `createComanda` e `updateComandaStatus` são mutações financeiras → log de auditoria via `financial_audit_log` existente ✅
- [x] **Segmentação**: Feature em `features/comandas/`; imports externos via `index.ts` ✅
- [x] **Responsividade**: Guia `RESPONSIVIDADE.md` aplicado; breakpoints 320/768/1024 documentados na spec ✅

## Project Structure

### Documentation (this feature)

```text
specs/046-unificar-comandas/
├── plan.md              ← este arquivo
├── research.md          ← Phase 0 ✅
├── data-model.md        ← Phase 1 ✅
├── quickstart.md        ← Phase 1 ✅
├── contracts/
│   └── server-actions.md ← Phase 1 ✅
└── tasks.md             ← Phase 2 (gerado por /speckit-tasks)
```

### Source Code

```text
features/comandas/               ← nova feature (substitui recepcao + commands)
├── index.ts
├── types.ts
├── actions/
│   ├── get-comandas-board.ts    ← Server Action: busca KPIs + board
│   ├── create-comanda.ts        ← Server Action: criação manual
│   ├── create-comanda-from-appointment.ts ← Server Action: via agendamento
│   ├── update-comanda-status.ts ← Server Action: transição de status
│   └── update-comanda.ts        ← Server Action: edição de dados
├── components/
│   ├── comandas-page.tsx        ← página principal (Client Component)
│   ├── kpi-cards.tsx            ← 4 cards de KPI
│   ├── comandas-kanban.tsx      ← quadro kanban com @dnd-kit
│   ├── comanda-card.tsx         ← card individual no kanban
│   ├── nova-comanda-dialog.tsx  ← modal criação manual
│   ├── comanda-detail-dialog.tsx ← modal detalhe + edição + status
│   └── period-selector.tsx      ← seletor de período (hoje/semana/customizado)
└── hooks/
    ├── use-comandas-board.ts    ← React Query (staleTime: 30s)
    ├── use-create-comanda.ts
    ├── use-update-comanda-status.ts
    └── use-update-comanda.ts

features/appointments/
└── components/
    └── criar-comanda-button.tsx ← novo botão "Criar Comanda" na tela de Agenda

app/(dashboard)/
├── comandas/
│   └── page.tsx                 ← nova rota Server Component
└── recepcao/                    ← DEPRECADA → redirect para /comandas

supabase/migrations/
└── 048_create_get_comandas_board_fn.sql ← nova RPC

components/lumy/
└── dashboard-shell.tsx          ← MODIFICADO: "Recepção" → "Comandas"
```

**Structure Decision**: Feature-first. `features/comandas/` encapsula toda a lógica do novo módulo. A feature `features/recepcao/` será mantida durante a transição e removida após validação. `features/commands/` terá seus hooks/componentes de abertura e fechamento de comanda migrados e mantidos temporariamente para a tela de caixa (que ainda usa `OpenCommandsList`).

## Complexity Tracking

Nenhuma violação de Constitution identificada. Sem entradas necessárias.

---

## Phase 0: Research ✅

Ver [research.md](./research.md) — todas as decisões técnicas resolvidas:

1. Tabela `cashier_tickets` reutilizada sem alterações estruturais
2. Feature `commands` + `recepcao` mergeadas em `features/comandas/`
3. `@dnd-kit/core` para drag-and-drop acessível
4. Nova RPC `get_comandas_board` com filtro de período e role
5. Filtro de role aplicado server-side
6. Semana atual = segunda a domingo (date-fns-tz, fuso salão)
7. CMD-XXXX gerado client-side a partir de `public_id`

---

## Phase 1: Design & Contracts ✅

### 1. Data Model

Ver [data-model.md](./data-model.md):
- Tabela: `cashier_tickets` (existente, sem alterações de schema)
- Nova RPC: `get_comandas_board(p_salon_id, p_start_date, p_end_date, p_employee_id?)`
- Tipos TypeScript definidos em `features/comandas/types.ts`
- Mapeamento de status DB ↔ kanban documentado
- Transições de status válidas documentadas

### 2. Contracts

Ver [contracts/server-actions.md](./contracts/server-actions.md):
- `getComandasBoard` — query principal com filtro de período
- `createComanda` — criação manual
- `createComandaFromAppointment` — criação via agendamento (com guard de duplicidade)
- `updateComandaStatus` — transição de status (drag-and-drop + botão)
- `updateComanda` — edição de dados (bloqueado para `finalizada`)

### 3. Decisões de UI (seguindo imagem de referência `lumy-design-system/project/pages/comandas.png`)

#### Header da página
- Título: "Visão Geral" + subtítulo "Acompanhe o desempenho do salão hoje."
- Botão "+ Nova Comanda" no canto direito (token `bg-primary` — Plum)

#### KPI Cards (4 cards em grid horizontal)
- Comandas Abertas — ícone clipboard, valor numérico
- Em Atendimento — ícone users, valor numérico
- Fechadas — ícone check, valor numérico
- Faturamento (Hoje/período) — ícone $, valor monetário + delta % vs. período anterior

#### Kanban Board
- Título "Quadro de Comandas" + filtros: "Todos os profissionais" (dropdown) + seletor de data
- 3 colunas: Abertas / Em Atendimento / Fechadas
- Contador de cards por coluna
- Card: número CMD, nome cliente, horário agendado, serviços (chips), profissional, total estimado
- Drag-and-drop entre colunas via @dnd-kit

#### Responsividade do Kanban
- Mobile (< 768px): `flex-col` — colunas empilhadas, card 100% width, sem D&D (touch fallback com botão)
- Tablet (768–1023px): scroll horizontal `overflow-x-auto`, colunas com `min-w-[280px]`
- Desktop (≥ 1024px): `grid grid-cols-3`, drag-and-drop habilitado

#### Botão "Criar Comanda" na Agenda
- Aparece em cada card/linha de agendamento com status ativo (não Cancelado/Finalizado)
- Desabilitado + tooltip "Comanda já criada" se já existe comanda vinculada
- Ao clicar: chama `createComandaFromAppointment` → toast de sucesso com número CMD

### 4. Navegação

`dashboard-shell.tsx`:
```diff
- { href: "/recepcao", label: "Recepção", icon: Sparkles },
+ { href: "/comandas", label: "Comandas", icon: ClipboardList },
```

`app/(dashboard)/recepcao/page.tsx`:
```typescript
// redirect permanente para /comandas
import { redirect } from 'next/navigation'
export default function Page() { redirect('/comandas') }
```
