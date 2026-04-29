# Checklist — Responsividade Mobile PWA

Gate obrigatório do projeto (regra de `lumy-design-system/project/RESPONSIVIDADE.md`). Validar **antes de marcar qualquer tela como pronta**.

## Viewports a testar

| Largura | Dispositivo de referência |
|---|---|
| 320px | iPhone SE 1ª geração |
| 360px | Samsung Galaxy padrão |
| 414px | iPhone 11/Pro Max |
| 768px | iPad portrait |
| 1024px+ | Desktop (frame mobile centralizado, max-w ~480px) |

## Critérios universais (toda tela)

- [ ] Sem overflow horizontal em **nenhum** dos 5 viewports
- [ ] Touch targets ≥ 44×44px (botões, chips, ícones de nav, itens de lista clicáveis)
- [ ] Safe-area iOS respeitada (top notch, bottom home indicator)
- [ ] Foco visível em navegação por teclado (TAB)
- [ ] Contraste ≥ 4.5:1 para texto normal e ≥ 3:1 para texto grande
- [ ] Tabela vira card empilhado em ≤ 768px (regra do projeto)
- [ ] Bottom nav permanece visível e não sobrepõe conteúdo (padding-bottom no main)
- [ ] Scroll suave; sem barra horizontal nunca
- [ ] Tipografia mínima legível: corpo ≥ 14px, secundário ≥ 12px

## Por tela

### Login (`/mobile/login`)
- [ ] Logo e CTA visíveis sem scroll em 320×568 (iPhone SE)
- [ ] Inputs ocupam largura confortável com padding interno ≥ 12px
- [ ] Teclado virtual aberto não esconde botão "Entrar" (scroll-into-view)

### Comandas — lista (`/mobile/comandas`)
- [ ] KPIs (3 cards) cabem em 1 linha em 320px ou viram 2+1 com clareza
- [ ] Chips de filtro scrollam horizontalmente sem cortar
- [ ] Card de comanda mantém legibilidade com nome longo (truncate com ellipsis)
- [ ] Header com data e botão "+ Nova" não quebra em 320px

### Comanda — detalhe (`/mobile/comandas/[id]`)
- [ ] Header com cliente + status visível sem scroll inicial
- [ ] Card de total fixo no topo ao rolar (sticky)
- [ ] Sheet "Adicionar serviço" não excede 90vh; scroll interno funciona
- [ ] Lista de serviços não corta valor à direita

### Nova comanda (`/mobile/comandas/nova`)
- [ ] Form não quebra com erros de validação
- [ ] Multi-select de serviços funciona com touch (sem hover-only)
- [ ] CTA "Criar" sempre visível ou sticky na base

### Agenda (`/mobile/agenda`)
- [ ] Setas < > têm 44×44px
- [ ] Swipe horizontal entre dias não conflita com scroll vertical
- [ ] Card de agendamento mantém dados essenciais em 320px

### Ganhos (`/mobile/ganhos`)
- [ ] Toggle Semana/Mês ocupa 100% sem cortar texto
- [ ] Mini-gráfico Seg–Dom cabe em 320px (cada barra ≥ 24px)
- [ ] 3 KPIs (Atendimentos / Ticket Médio / Maior Serviço) em 1 linha em 320px
- [ ] Lista de detalhamento — acordeão abre sem causar layout shift

### Perfil (`/mobile/perfil`)
- [ ] Avatar e dados centralizados; itens de lista têm chevron à direita (44px alvo)
- [ ] Botão "Sair" sempre visível na base ou em scroll natural

## Acessibilidade complementar

- [ ] Roles ARIA corretos em nav, list, dialog, sheet
- [ ] `aria-label` em ícones-only buttons
- [ ] Alterações de status (toast, banner offline) anunciadas via `aria-live`
- [ ] Inputs com `<label>` associado (não placeholder-only)

## PWA específico

- [ ] Theme-color barra do navegador = `#6F2D5C`
- [ ] Splash screen iOS sem distorção
- [ ] Ícone instalado é nítido em todos os tamanhos (192/512)
- [ ] App instalado abre em `/mobile` (não em `/`)

## Aprovação

| Tela | Validador | Data |
|---|---|---|
| Login | | |
| Comandas lista | | |
| Comanda detalhe | | |
| Nova comanda | | |
| Agenda | | |
| Ganhos | | |
| Perfil | | |
