# Fonts

Lumy uses **Inter** as its single typeface.

- Loaded from Google Fonts in production (`fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700`).
- License: SIL Open Font License 1.1.
- Download for offline / local use: https://rsms.me/inter/

No local font files are bundled in the source repo; we follow the same pattern here. If you need local fallbacks, add `Inter-roman.var.woff2` and `Inter-italic.var.woff2` to this folder and wire up `@font-face` in `colors_and_type.css`.
