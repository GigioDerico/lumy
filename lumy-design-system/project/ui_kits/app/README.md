# Lumy App · UI Kit

A high-fidelity, mostly-cosmetic recreation of the Lumy salon-management web app as observed in the `Designsystemlumy` codebase.

## Structure

| File | What it is |
|---|---|
| `index.html` | Mounts the full dashboard (click a comanda to open the drawer). |
| `styles.css` | All Lumy tokens + component styles (self-contained). |
| `App.jsx` | Composed dashboard + state (selected comanda, active nav). |
| `Sidebar.jsx` | 256px fixed sidebar with brand, nav groups, active wash. |
| `Header.jsx` | Sticky header with search, notifications, avatar. |
| `Primitives.jsx` | `LumyButton · LumyBadge · LumyCard · LumyKPI`. |
| `ComandaBoard.jsx` | 3-column kanban (Aberta · Em Atendimento · Fechada). |
| `ComandaDrawer.jsx` | Right-side drawer with services, products, payment summary. |

## Screens demonstrated

- **Visão Geral** (dashboard) — 4 KPI cards, kanban board, transactions table.
- **Drawer** — clicking any comanda opens a drawer matching the source `ComandaDrawer.tsx`.

Other routes (Agenda, Clientes, Caixa, Catálogo, Financeiro, etc.) are accessible in the sidebar but navigate within the same mock view — the source repo only implements the dashboard as an actual view.

## Fidelity notes

Component implementations are simplified (no Radix, no shadcn). Visual tokens, spacing, radii, and copy are taken directly from the source codebase. Icons are Lucide via CDN.
