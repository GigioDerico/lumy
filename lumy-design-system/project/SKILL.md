---
name: lumy-design
description: Use this skill to generate well-branded interfaces and assets for Lumy (SaaS for salons & beauty studios, premium clean + beauty touch, pt-BR), either for production or throwaway prototypes / mocks / decks.
user-invocable: true
---

Read the README.md file within this skill, and explore the other available files.

If creating visual artifacts (slides, mocks, throwaway prototypes, etc), copy assets out and create static HTML files for the user to view. If working on production code, you can copy assets and read the rules here to become an expert in designing with this brand.

If the user invokes this skill without any other guidance, ask them what they want to build or design, ask some questions, and act as an expert designer who outputs HTML artifacts _or_ production code, depending on the need.

## Quick orientation

- **Brand** Lumy · SaaS para salões e estúdios de beleza · pt-BR by default
- **Palette** Plum `#6F2D5C` primary, rose `#E96A8D`, champagne `#D8B26E`, cream `#FAF7F5` bg, ink `#1F2937`, slate `#667085`, warm border `#E7E1DC`, semantic emerald/amber/red/blue
- **Type** Inter only (400/500/600/700) via Google Fonts
- **Shape language** rounded-full buttons & pills, rounded-2xl cards, soft shadow-sm, warm borders at /60 opacity
- **Icons** Lucide outline — CDN in HTML, `lucide-react` in code
- **Tone** calm, direct pt-BR, sentence case, no emoji, salon-native vocabulary (comanda, agenda, caixa, colaboradores, unidade)

## Files in this skill

- `README.md` — content fundamentals, visual foundations, iconography
- `RESPONSIVIDADE.md` — guia mobile-first obrigatorio antes de criar funcao nova
- `colors_and_type.css` — drop-in tokens (colors, type, spacing, radii, shadows) + semantic defaults
- `fonts/` — Inter notes (Google Fonts)
- `assets/` — logo mark, lockup, favicon
- `preview/` — small card HTMLs showing each token / component in isolation
- `ui_kits/app/` — working recreation of the Lumy dashboard (Sidebar, Header, KPIs, Kanban, Drawer); `index.html` runs it with React+Babel inline

## Using the kit

For throwaway mocks, link `colors_and_type.css` + Lucide + Inter and you're 80% there. For a full product-looking screen, copy `ui_kits/app/styles.css` and the JSX primitives — the class names already match.

## Mandatory pre-function gate

Before starting any new function, consult `RESPONSIVIDADE.md` and validate the mandatory responsiveness checklist (mobile, tablet, desktop, touch target, no horizontal overflow, table/card behavior, performance).
