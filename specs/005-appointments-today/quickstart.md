# Quickstart: Agendamentos do Dia

**Branch**: `005-appointments-today`

## Pré-requisitos no banco

Confirmar que existem:
- Tabela `public.appointments` com colunas: `id`, `salon_id`, `customer_id`, `service_id`, `employee_id`, `status`, `start_time`, `end_time`, `deleted_at`
- Tabela `public.customers` com: `id`, `salon_id`, `name`, `phone`
- Tabela `public.services` com: `id`, `salon_id`, `name`, `duration_minutes`, `price` (integer, centavos)
- Tabela `public.employees` com: `id`, `salon_id`, `name`
- Foreign keys: `appointments.customer_id → customers.id`, `appointments.service_id → services.id`, `appointments.employee_id → employees.id`

## Arquivos a criar

```
app/
└── api/
    └── appointments/
        └── today/
            └── route.ts

features/
└── appointments/
    ├── index.ts
    ├── types.ts
    ├── hooks/
    │   └── use-today-appointments.ts
    └── components/
        └── appointments-list.tsx
```

## Arquivo a atualizar

```
app/(dashboard)/agenda/page.tsx  ← Substituir mock por <AppointmentsList />
```

## Ordem de implementação

1. `features/appointments/types.ts`
2. `app/api/appointments/today/route.ts`
3. `features/appointments/hooks/use-today-appointments.ts`
4. `features/appointments/components/appointments-list.tsx`
5. `features/appointments/index.ts`
6. `app/(dashboard)/agenda/page.tsx` — integrar

## Verificação rápida

```bash
# 401 — sem auth
curl -s http://localhost:3001/api/appointments/today | jq .

# 200 — com admin (substituir cookie real)
curl -s "http://localhost:3001/api/appointments/today" \
  -H "Cookie: <session>" | jq .

# 200 — filtro por status
curl -s "http://localhost:3001/api/appointments/today?status=Confirmado" \
  -H "Cookie: <session>" | jq .

# 400 — status inválido
curl -s "http://localhost:3001/api/appointments/today?status=Invalido" \
  -H "Cookie: <session>" | jq .

# 400 — employee_id inválido
curl -s "http://localhost:3001/api/appointments/today?employee_id=nao-uuid" \
  -H "Cookie: <session>" | jq .
```

## Design tokens (Lumy Design System)

| Elemento | Token |
|----------|-------|
| Card da lista | `rounded-2xl border border-border/60 bg-card shadow-sm` |
| Header do card | `flex items-center justify-between border-b border-border/60 px-6 py-5` |
| Linha de agendamento | `flex items-center gap-4 py-4`, hover `hover:bg-muted/50` |
| Horário | `text-sm font-semibold text-primary`, ícone `Clock` |
| Nome do cliente | `text-sm font-semibold` |
| Telefone | `text-xs text-muted-foreground` |
| Serviço | ícone `Scissors text-muted-foreground size-4`, `text-sm` |
| Colaborador | ícone `UserCircle text-muted-foreground size-4`, `text-sm` |
| Badge Confirmado | `bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold` |
| Badge Pendente | `bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold` |
| Badge Finalizado | `bg-emerald-500/10 text-emerald-700 rounded-full px-2 py-0.5 text-xs font-semibold` |
| Badge Cancelado | `bg-destructive/10 text-destructive rounded-full px-2 py-0.5 text-xs font-semibold` |
| Empty state | `border-2 border-dashed border-border/50 bg-muted/20`, ícone `Calendar` em círculo `bg-muted rounded-full size-10` |
| Skeleton loading | `Skeleton h-16 rounded-xl` por linha (repetir 3x) |
