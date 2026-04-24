# Guia de Responsividade Completa - Lumy

Status: Pre-implementacao  
Data: 24 de abril de 2026  
Objetivo: garantir que todas as funcoes sejam responsivas desde o inicio

## Estrategia (mobile-first)

O desenvolvimento de interface deve sempre iniciar em mobile (360px), depois evoluir para tablet (768px) e desktop (1024px+).

## Breakpoints padrao

| Dispositivo | Resolucao | CSS | Uso |
|---|---|---|---|
| Celular | 320px - 767px | `max-width: 767px` | iPhone e Android |
| Tablet | 768px - 1023px | `min-width: 768px` | iPad e tablets |
| Desktop | 1024px+ | `min-width: 1024px` | notebooks e desktops |

### Tailwind

```html
<!-- Mobile first -->
<div class="block md:hidden">Mobile Menu</div>
<div class="hidden md:block">Desktop Menu</div>

<!-- Tailwind breakpoints -->
<!-- sm: 640px -->
<!-- md: 768px -->
<!-- lg: 1024px -->
<!-- xl: 1280px -->
<!-- 2xl: 1536px -->
```

## Design tokens responsivos

### Tipografia

```css
/* Mobile */
h1 { font-size: 24px; }
h2 { font-size: 20px; }
h3 { font-size: 18px; }
p  { font-size: 14px; }

/* Tablet */
@media (min-width: 768px) {
  h1 { font-size: 32px; }
  h2 { font-size: 24px; }
  h3 { font-size: 20px; }
  p  { font-size: 16px; }
}

/* Desktop */
@media (min-width: 1024px) {
  h1 { font-size: 36px; }
  h2 { font-size: 28px; }
  h3 { font-size: 22px; }
  p  { font-size: 16px; }
}
```

### Espacamento

- Mobile: base 8px
- Tablet: base 12px
- Desktop: base 16px

### Cores (fixas)

- Primary: `#6B3F99`
- Secondary: `#E8D7F1`
- Success: `#28A745`
- Danger: `#DC3545`
- Warning: `#FFC107`
- Info: `#17A2B8`

## Grid responsivo

### Mobile (1 coluna)

```html
<div class="grid grid-cols-1 gap-4">
  <div>Card 1</div>
  <div>Card 2</div>
  <div>Card 3</div>
</div>
```

### Tablet (2 colunas)

```html
<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
  <div>Card 1</div>
  <div>Card 2</div>
  <div>Card 3</div>
  <div>Card 4</div>
</div>
```

### Desktop (3+ colunas)

```html
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  <div>Card 1</div>
  <div>Card 2</div>
  <div>Card 3</div>
  <div>Card 4</div>
  <div>Card 5</div>
  <div>Card 6</div>
</div>
```

## Menu lateral responsivo

### Mobile (320-767)

- Menu oculto por padrao (drawer).
- Botao hamburger visivel.
- Overlay fecha menu ao clicar fora.
- Menu nao ocupa espaco fixo do conteudo.

### Tablet (768-1023)

- Sidebar reduzida com icones.
- Tooltip no hover.
- Conteudo com area principal maior.

### Desktop (1024+)

- Sidebar completa sempre visivel.
- Icone + texto.
- Scroll vertical se necessario.

## Padroes de componentes

### Botoes

```html
<button class="w-full md:w-auto py-3 md:py-2 px-4 md:px-6 lg:px-8 rounded-lg bg-purple-600 text-white">
  Acao
</button>
```

### Tabelas

- Mobile: linhas devem virar cards.
- Tablet/Desktop: tabela tradicional.

### Modais

- Mobile: full screen.
- Tablet/Desktop: modal centralizado.

## Navegacao por breakpoint

- Mobile: Drawer + overlay, fecha no clique externo ou ao concluir acao.
- Tablet: Sidebar colapsada com icones.
- Desktop: Sidebar completa sempre visivel.

## Performance mobile

- Tempo alvo: menos de 3 segundos em mobile.
- Imagens otimizadas e, quando possivel, WebP.
- `loading="lazy"` para imagens nao criticas.
- Evitar bundle desnecessario em telas iniciais.

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
```

## Estrutura base responsiva

```html
<main class="flex-1 p-4 md:p-6 lg:p-8">
  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
    <!-- cards -->
  </div>
</main>
```

## Regra obrigatoria para novas funcoes

Antes de implementar qualquer nova funcao, o time deve validar explicitamente:

1. Funciona em mobile (320px)?
2. Funciona em tablet (768px)?
3. Funciona em desktop (1024px)?
4. Menu esta acessivel?
5. Botoes tem pelo menos 44x44px?
6. Texto e legivel (>=14px em mobile)?
7. Tabelas viram cards em mobile?
8. Imagens estao otimizadas?
9. Nao ha overflow horizontal?
10. Inputs tem comportamento de foco correto?

Sem essa validacao, a implementacao nao deve ser considerada concluida.
