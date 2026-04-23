---
name: Usar Lumy Design System em specs e planos
description: O usuário exige que todo planejamento e especificação de UI referencie o Lumy Design System
type: feedback
---

Sempre referenciar o Lumy Design System ao planejar features com UI.

**Why:** O usuário instrui explicitamente "sempre planejar com base no lumy-design-system" e "faça tudo isso sempre com base no design system lumy".

**How to apply:**
- Em `plan.md`: mencionar os tokens Lumy (Plum `#6F2D5C`, Rose `#E96A8D`, Cream `#FAF7F5`, Inter font) na seção Technical Context
- Em contratos de UI: incluir tokens de cor e estilo para erros, botões e inputs
- Em `quickstart.md`: incluir seção "Verificar Design System Lumy" com checklist visual
- Arquivos de referência: `lumy-design-system/project/colors_and_type.css`, `lumy-design-system/project/ui_kits/app/Primitives.jsx`
- Componentes shadcn/ui em `components/ui/` devem usar o preset Nova do Lumy
