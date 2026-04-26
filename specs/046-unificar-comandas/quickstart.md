# Quickstart: Unificação da Tela de Comandas

## Pré-requisitos

- Branch: `046-unificar-comandas`
- Supabase local rodando (`supabase start`)
- `pnpm install` (sem novas dependências obrigatórias — `@dnd-kit/core` pode ser necessário)

## Verificar dependência de drag-and-drop

```bash
# Verificar se @dnd-kit já está instalado
grep -i "dnd-kit" package.json

# Se não estiver, instalar:
pnpm add @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

## Aplicar migration

```bash
# Criar e aplicar a migration da função get_comandas_board
supabase migration new create_get_comandas_board_fn
# editar o arquivo gerado em supabase/migrations/
supabase db reset  # ou supabase migration up
```

## Estrutura de arquivos a criar

```text
features/comandas/
├── index.ts
├── types.ts
├── actions/
│   ├── get-comandas-board.ts
│   ├── create-comanda.ts
│   ├── create-comanda-from-appointment.ts
│   ├── update-comanda-status.ts
│   └── update-comanda.ts
├── components/
│   ├── comandas-page.tsx
│   ├── kpi-cards.tsx
│   ├── comandas-kanban.tsx
│   ├── comanda-card.tsx
│   ├── nova-comanda-dialog.tsx
│   ├── comanda-detail-dialog.tsx
│   └── period-selector.tsx
└── hooks/
    ├── use-comandas-board.ts
    ├── use-create-comanda.ts
    ├── use-update-comanda-status.ts
    └── use-update-comanda.ts

app/(dashboard)/comandas/
└── page.tsx

features/appointments/components/
└── criar-comanda-button.tsx     # novo botão para tela de agenda
```

## Arquivos a modificar

```text
components/lumy/dashboard-shell.tsx
  → trocar { href: "/recepcao", label: "Recepção" }
    por    { href: "/comandas", label: "Comandas" }

features/appointments/components/appointments-list.tsx  (ou appointment-details-content.tsx)
  → adicionar <CriarComandaButton appointmentId={...} status={...} />

supabase/migrations/048_create_get_comandas_board_fn.sql  (novo)
```

## Fluxo de teste manual

1. Acesse `/comandas` — deve exibir KPIs e kanban com comandas da semana atual
2. Clique em "+ Nova Comanda" — preencha cliente/serviço/profissional — confirme
3. Card deve aparecer na coluna "Abertas"
4. Arraste o card para "Em Atendimento" — status deve atualizar
5. Clique no card → detalhe → edite um serviço — confirme
6. Acesse `/agenda` — localize um agendamento ativo — clique em "Criar Comanda"
7. Comanda deve aparecer no kanban em "Abertas" com dados pré-preenchidos
8. Tente criar comanda novamente para o mesmo agendamento — botão deve estar desabilitado

## Validar responsividade

```bash
# Abrir DevTools no Chrome → modo responsivo
# Testar em: 320px (mobile), 768px (tablet), 1280px (desktop)
# Kanban mobile: colunas empilhadas verticalmente
# Kanban tablet: scroll horizontal entre colunas
# Kanban desktop: 3 colunas lado a lado
```
