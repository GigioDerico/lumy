# Lumy Design System

> **Lumy** is a SaaS for beauty salons and studios.
> Positioning: **premium clean with a beauty touch** — a tool that feels as polished as the spaces it runs.
> Primary language: **Brazilian Portuguese**.

This folder is the source of truth for Lumy's visual identity, voice, and component vocabulary. It is both a reference for human designers and a skill package for design agents.

---

## Sources

All visual and product context here is derived from:

- **Design System repo** — `github.com/GigioDerico/Designsystemlumy` (branch `main`)
  - Original Figma: `https://www.figma.com/design/IFE2TEdLvZul8qiVbkvMtG/Design-System-para-Lumy`
  - Built on **shadcn/ui** + **Radix** + **Tailwind v4** + **lucide-react** icons.
  - Photos via Unsplash (attribution in `ATTRIBUTIONS.md` of the source repo).
- **Brand brief** — Lumy = SaaS para salões e estúdios de beleza · _premium clean, com toque beauty_.

The actual product surface we recreate is the **Lumy salon-management web app** (operator-facing dashboard), as documented in `src/app/...` of the source repo. A separate marketing/website product was **not** supplied; we do not invent one.

---

## Index

| File / folder | What it is |
|---|---|
| `README.md` | This file — content fundamentals, visual foundations, iconography. |
| `SKILL.md` | Cross-compatible agent-skill spec for generating Lumy-branded artifacts. |
| `RESPONSIVIDADE.md` | Guia oficial de responsividade mobile-first para uso antes de cada nova funcao. |
| `colors_and_type.css` | All color, type, spacing, radii, shadow tokens as CSS vars + semantic defaults. |
| `fonts/` | Font licensing notes. Inter is loaded from Google Fonts CDN. |
| `assets/` | Logo marks, favicons, generic imagery placeholders. |
| `preview/` | Small HTML cards registered in the Design System tab (tokens, components). |
| `ui_kits/app/` | UI kit for the Lumy salon-management app — components + `index.html` demo. |

---

## Brand snapshot

- **Name** Lumy
- **Category** Vertical SaaS (beauty & wellness operations)
- **Users** Salon owners, managers, and front-desk staff in BR
- **Promise** Fast daily operations (comandas, agenda, caixa) with a high-end feel
- **Visual DNA** Deep plum + warm cream, rounded-2xl cards, soft shadows, Inter type
- **Voice** Calm, professional, confidently simple — speaks to business owners

---

## CONTENT FUNDAMENTALS

Lumy writes like a **helpful receptionist with business sense** — warm, direct, never slangy.

### Language
- **Portuguese (pt-BR)** everywhere in the product. Prices in `R$`, dates in `dd/mm` or contextual ("Hoje", "Ontem, 14:20").
- **Sentence case** for everything: buttons, headers, nav, labels. No ALL CAPS in UI (the only exception is the small eyebrow/caption `text-xs uppercase tracking-wider` used on things like "TOTAL ESTIMADO").
- **Title case** is avoided; use only one-word nav labels or sentence-case phrases.

### Person & tone
- **Implied "você" without pronouns** — the UI talks _to_ the user without being chatty. "Acompanhe o desempenho do salão hoje." (not "Acompanhe _você_ o desempenho…")
- Calm imperatives on buttons: "Fechar Conta", "Adicionar Produto", "Nova Comanda", "Salvar Rascunho", "Ver todas".
- Never playful exclamations, never "!", no "Ops!" or "Oba!". No emoji in product copy.
- **Numbers first** on KPIs. Label above, big number below, tiny trend at the bottom.

### Vocabulary (salon-native terms — keep these)
- **Comanda** — open ticket / tab for a client's visit
- **Agenda** — bookings calendar
- **Caixa** — cash register / day close
- **Serviços · Pacotes · Categorias** — catalog hierarchy
- **Colaboradores** — staff (never "funcionários" in UI)
- **Unidade** — branch/location
- **Vales · Despesas · Fluxo de Caixa** — finance module
- **Atendimento** — an in-progress service
- **Aberta / Em Atendimento / Fechada** — the three comanda statuses

### Copy examples (from the real product)
- Page title: **"Visão Geral"** + subtitle **"Acompanhe o desempenho do salão hoje."**
- Empty state (kanban column): **"Nenhuma comanda"**
- Button stack on drawer: **"Salvar Rascunho"** / **"Fechar Conta"**
- Header chip: **"Trocar unidade"** (not "Mudar filial")
- Transaction status badges: **Pago · Pendente · Cancelado**

### Casing rules — quick reference
| Element | Example | Style |
|---|---|---|
| Page title (h1) | Visão Geral | Sentence case, bold |
| Section (h3) | Quadro de Comandas | Sentence case, semibold |
| Button | Nova Comanda | Sentence case, semibold |
| Nav item | Agenda | One word, sentence case |
| Nav group | Operação | Sentence case, UPPERCASE tracking-wider + `xs` |
| Eyebrow/caption | TOTAL ESTIMADO | UPPERCASE, tracking-wider |
| Status badge | Pago | Sentence case |

### Emoji & unicode
- **No emoji** in product surface. Not in empty states, not in toasts, not in onboarding.
- Unicode as icons is avoided — use Lucide instead (see ICONOGRAPHY).

---

## VISUAL FOUNDATIONS

### Palette
- **Primary** `#6F2D5C` (plum) — used at full strength for primary CTAs, active nav, totals; at 10% tint for status pills and selected rows.
- **Accent** `#E96A8D` (rose) — chart only / rare highlights. Never a button background.
- **Champagne** `#D8B26E` — luxury accent, chart 3.
- **Background** `#FAF7F5` (cream) — the app surface. **Never** pure white behind cards.
- **Cards** `#FFFFFF` on cream — creates the warm layered feel.
- **Borders** `#E7E1DC` — warm taupe, often used at `/60` opacity (`border-border/60`) so cards look softer than a hard line.
- **Ink** `#1F2937` foreground; **Slate** `#667085` muted foreground.
- **Semantic** emerald `#16A34A` (pago / receita), amber `#F59E0B` (em atendimento), red `#DC2626` (cancelado / destrutivo), blue `#3B82F6` (info).

### Type
- **Single family: Inter** (400/500/600/700). That's the entire type system.
- Scale is 12 · 14 · 16 · 18 · 20 · 24 · 30. Base is 16px, line-height 1.5 on almost everything.
- Display numbers (KPI values, totals) use `text-3xl font-semibold tracking-tight` — slightly tightened to feel premium.
- Monospace only for IDs (`CMD-1042`, `TRX-091`) at `text-xs` in muted color.

### Spacing
- 4px grid. Cards are `p-6` (24px). Card stacks gap `gap-6`. Dense tables use `p-3` rows.
- Main content padding is `p-8` (32px) around the outlet.

### Radii
- **`rounded-full`** for buttons, badges, status pills, small icon buttons, avatar — THE signature move. Even search input is `rounded-full`.
- **`rounded-2xl`** (16–24px) for cards, panels, modals.
- **`rounded-xl`** (12px) for nested cards inside kanban columns.
- **`rounded-md`** (8px) only for tiny elements (sidebar nav links, logo square).

### Backgrounds
- No full-bleed photography in the app. No gradient washes. No patterns or textures.
- The cream background IS the background treatment — warmth comes from color, not imagery.
- Avatars use real Unsplash portraits (warm, natural light); decorative photos are avoided in chrome.

### Cards
- White fill, 1px `var(--border)` at ~60% opacity, `rounded-2xl`, `shadow-sm`.
- Hover: `shadow-md` + optional `border-primary/40`.
- Nested cards (kanban lane item): `rounded-xl`, thinner border, same shadow-sm.
- Dashed empty-state cards: `border-2 border-dashed border-border/50`, muted bg, icon in a circle.

### Shadows
- Ultra-subtle by default: `shadow-sm`. Never dramatic.
- Drawers use `shadow-2xl`; bottom action bars get an upward shadow `0 -4px 10px -4px rgba(0,0,0,0.05)`.
- No inner shadows anywhere.

### Borders & dividers
- Borders are always the warm taupe — never pure grey. Often `/60` or `/50` opacity.
- Table rows use `border-border/60` as bottom dividers.
- Totals section uses **dashed** borders (`border-dashed`) to distinguish summary from data.

### Hover / press / active states
- **Hover (buttons):** lighten the primary to 90% (`hover:bg-primary/90`) or darken secondary. Ghost buttons get `bg-accent` (the muted bg).
- **Hover (cards):** shadow deepens + border tints primary.
- **Hover (rows/menu):** `hover:bg-muted/50` — subtle cream wash.
- **Active nav:** `bg-primary/10 text-primary` — soft plum wash, full plum text.
- **Press:** no scale transform; rely on color shift. (No bouncy presses.)
- **Focus:** 2px ring in primary color with 2px offset.

### Transparency & blur
- Drawer backdrop: `bg-black/20 backdrop-blur-sm` — the only frequent use of blur.
- Tint overlays for status pills: plum/emerald/amber/red all shown at **10% alpha bg** + solid text + **20% alpha border**. This is the recurring "soft status pill" recipe.

### Animation
- Transitions are `transition-colors`, `transition-all`, `transition-opacity` — **default durations, default easing**. No bounces, no springs, no staggered reveals in the production chrome.
- Drawer slides in with `duration-300 ease-in-out`.
- Hover transitions on cards are `transition-all` (shadow + border shift).
- Motion library (`motion`) is installed but used sparingly.

### Imagery
- Avatar photos are warm-toned, natural light, portrait orientation. No b&w, no heavy filters.
- No hand-drawn illustrations. No 3D renders. No gradients-as-imagery.

### Layout rules
- Fixed two-pane: 256px sidebar · flex main column.
- Sticky header (`h-16`, white bg, bottom border).
- Main content sits on `bg-muted/30` (a subtle cream shift from the sidebar's pure white) with `p-8`.
- Dashboards are vertical stacks of `rounded-2xl` sections separated by `gap-8`.

## RESPONSIVIDADE (MANDATORY)

Toda funcao nova deve seguir o guia em `RESPONSIVIDADE.md` antes de iniciar implementacao.

Regras minimas obrigatorias:

- Abordagem mobile-first (320px -> 768px -> 1024px+).
- Menu lateral responsivo por breakpoint (drawer, colapsado, completo).
- Tabelas viram cards em mobile.
- Touch targets de pelo menos 44x44px.
- Zero overflow horizontal.
- Checklist de 10 itens preenchido antes de considerar a funcao pronta.

Se qualquer item nao for atendido, a entrega nao deve ser fechada como concluida.

---

## ICONOGRAPHY

Lumy uses **[Lucide](https://lucide.dev/)** exclusively (via `lucide-react` `0.487.0` in the source repo).

- **Style** Outline, stroke-based, 1.5–2px weight. No fills. No dual-tone. No color.
- **Default size** 16px (`h-4 w-4`) inline with text, 20px (`h-5 w-5`) in headers, 24px in hero spots.
- **Color** Almost always `text-muted-foreground` or `text-primary/70`. Never full-color icons.
- **Emoji** never used in product chrome. Not in onboarding, not in empty states, not in notifications.
- **Unicode glyphs** not used as icons — always prefer a Lucide import.

### Canonical icons in the product
These are the recurring icons found in the codebase — when you need to draw the same concept, use the same icon:

| Concept | Lucide name |
|---|---|
| Comanda | `ClipboardList` |
| Cliente | `Users` · `User` · `UserCircle` |
| Serviço | `Scissors` |
| Pacote | `Package` |
| Agenda | `Calendar` |
| Caixa | `Wallet` · `DollarSign` |
| Pagamento | `CreditCard` |
| Fluxo de caixa | `TrendingUp` |
| Despesa | `Receipt` |
| Colaboradores | `UserCircle` |
| Permissões | `ShieldCheck` |
| Unidade/filial | `Store` |
| Regras | `Sliders` |
| Integrações | `Link` |
| Assinatura / logo | `Sparkles` |
| Tendência positiva | `ArrowUpRight` |
| Tendência negativa | `ArrowDownRight` |
| Hora / tempo | `Clock` |
| Menu overflow | `MoreHorizontal` |
| Busca | `Search` |
| Notificação | `Bell` |
| Fechar / dismiss | `X` |
| Confirmar / concluir | `CheckCircle2` |
| Produto (add-on) | `Gift` |
| Expand / disclosure | `ChevronDown` |
| Nova coisa | `Plus` |

### Logo
The Lumy logo-lockup is a **rounded-md plum square containing `Sparkles`** + the wordmark **"Lumy"** in Inter Bold. It lives at top-left of the sidebar (`h-8 w-8` for the square, `text-xl font-bold tracking-tight` for the wordmark).

The `Sparkles` glyph is Lumy's symbolic mark — it suggests shine, polish, glow. See `assets/logo-mark.svg`, `assets/logo-lockup.svg`, `assets/favicon.svg`.

### Icon delivery
- Lucide is loaded via CDN in our HTML previews (`https://unpkg.com/lucide@latest/dist/umd/lucide.js`).
- In React code, import per-icon from `lucide-react`.

---

## Notes / substitutions
- **Fonts**: Inter loads from Google Fonts — no local `.ttf/.woff` is bundled in the source repo. If you need the font offline, download from [rsms.me/inter](https://rsms.me/inter/) (SIL OFL 1.1). Flagged to user.
- **Imagery**: the source repo pulls Unsplash URLs at render time. We do not bundle sample photos; use any warm-toned portrait as a stand-in.
- **Icons**: the `.woff` icon font doesn't exist — Lucide is used as tree-shaken React imports. CDN is the right substitute for plain-HTML artifacts.
