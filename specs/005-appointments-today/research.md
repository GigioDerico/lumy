# Research: Agendamentos do Dia

**Branch**: `005-appointments-today` | **Date**: 2026-04-20

## 1. Padrão de autenticação: admin OU staff

**Decision**: Verificar se `profile.role` está em `['admin', 'professional', 'receptionist']`. Qualquer das três roles tem acesso.

**Rationale**: O spec define "admin ou staff". No projeto, `staff` corresponde a `professional` e `receptionist` (vide `roleRedirectMap` em `sign-in.ts`). Todos os três papéis são usuários operacionais do salão que precisam consultar a agenda. Admin vê tudo; professional/receptionist veem tudo do seu salão (sem restrição automática por employee — o filtro `employee_id` é opcional e aplicado pelo chamador).

**Alternatives considered**: Restringir `professional` a ver apenas seus próprios agendamentos por padrão — descartado pois a spec não define essa restrição e complica o contrato sem benefício claro para MVP.

---

## 2. Query com JOINs via PostgREST nested select

**Decision**: Usar Supabase JS `.from('appointments').select('id, status, start_time, end_time, customers(id,name,phone), services(id,name,duration_minutes,price), employees(id,name)')` com filtros dinâmicos via `.eq()`, `.gte()`, `.lt()`.

**Rationale**: Diferentemente do dashboard (que precisava de agregações complexas), esta query é puramente JOIN + filtros opcionais. O PostgREST lida nativamente com related tables via foreign keys — sem necessidade de stored procedure. O código fica mais legível e não requer migration adicional além das tabelas de dados (criadas pelas features #24–30).

**Prerequisito**: FKs definidas no schema — `appointments.customer_id → customers.id`, `appointments.service_id → services.id`, `appointments.employee_id → employees.id` — para PostgREST resolver os joins automaticamente.

**Alternatives considered**: Supabase RPC — descartado pois não há agregação; query simples não justifica stored procedure.

---

## 3. Filtro de data "hoje em UTC-3" sem stored procedure

**Decision**: Calcular `todayStartUTC` e `tomorrowStartUTC` em JavaScript no Route Handler, usando aritmética simples de offset fixo -3h (Brasil aboliu DST em 2019).

```typescript
function getSpDayBoundsUTC(): { gte: string; lt: string } {
  const now = new Date()
  // "Hoje" em SP: pegar a data local em SP, tratar como meia-noite SP → UTC
  const spDateStr = now.toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' })
  // Construir meia-noite SP como UTC: "2026-04-20T00:00:00-03:00"
  const todayStart = new Date(`${spDateStr}T00:00:00-03:00`)
  const todayEnd   = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000)
  return { gte: todayStart.toISOString(), lt: todayEnd.toISOString() }
}
```

**Rationale**: `toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' })` retorna `YYYY-MM-DD` na timezone de SP de forma confiável. Combinar com `-03:00` produz o ISO correto para meia-noite SP em UTC. Brasil está permanentemente em UTC-3 desde abril/2019.

**Alternatives considered**: `date-fns/tz` — desnecessário para um único cálculo de offset fixo. RPC no banco — mais peso sem necessidade.

---

## 4. Validação de query params com Zod

**Decision**: Usar Zod para validar `employee_id` (UUID v4) e `status` (enum) antes de passá-los à query. Retornar 400 com detalhe se inválido.

```typescript
import { z } from 'zod'

const QuerySchema = z.object({
  employee_id: z.string().uuid().optional(),
  status: z.enum(['Confirmado', 'Pendente', 'Finalizado', 'Cancelado']).optional(),
})
```

**Rationale**: A constitution exige Zod em todas as fronteiras do sistema (Route Handlers). Validar antes de passar ao banco evita query injection e erros obscuros. UUID inválido → 400 descritivo conforme FR-008. Status inválido → 400 conforme FR-007.

---

## 5. Transformação de `price` de centavos para reais

**Decision**: Mapear cada appointment após a query: `price: service.price / 100`.

**Rationale**: Constitution proíbe float para dinheiro no banco (integer em centavos). A resposta JSON entrega reais (float) para o frontend, consistente com o padrão do dashboard metrics.

---

## 6. UI: Atualizar Agenda page com dados reais

**Decision**: Criar feature `features/appointments/` com hook `useTodayAppointments()` e componente `AppointmentsList`. Atualizar `app/(dashboard)/agenda/page.tsx` para usar o componente, mantendo-o como Server Component.

**Rationale**: O page da Agenda já tem o layout correto (hardcoded mock). A feature encapsula a lógica de dados. O padrão é idêntico ao `features/dashboard/` já implementado — Server Component page + Client Component com React Query.

**Nota sobre a Recepção**: `app/(dashboard)/recepcao/page.tsx` é um módulo separado (comandas/caixa). Esta feature foca na Agenda.

---

## 7. Isolamento multi-tenant

**Decision**: O `salon_id` é sempre obtido do perfil do usuário autenticado via `createServiceRoleClient()`. O filtro `employee_id` nunca escapa do escopo do salão porque a query inclui `AND salon_id = $salonId`.

**Rationale**: Mesmo que um atacante passe um `employee_id` de outro salão, a cláusula `salon_id` na query garante que não serão retornados agendamentos. FR-012 exige este comportamento.

---

## 8. Tokens de design Lumy para a lista de agendamentos

Baseado no `lumy-design-system/project/README.md` e no padrão já implementado em `agenda/page.tsx`:

| Elemento | Token |
|----------|-------|
| Card da lista | `rounded-2xl border border-border/60 bg-card shadow-sm` |
| Linha da lista | `divide-y divide-border/60`, hover `hover:bg-muted/50` |
| Horário | `text-sm font-semibold text-primary`, ícone `Clock` |
| Status Confirmado | `bg-primary/10 text-primary rounded-full text-xs` |
| Status Pendente | `bg-amber-500/10 text-amber-600 rounded-full text-xs` |
| Status Finalizado | `bg-emerald-500/10 text-emerald-700 rounded-full text-xs` |
| Status Cancelado | `bg-destructive/10 text-destructive rounded-full text-xs` |
| Colaborador | ícone `UserCircle`, `text-sm text-muted-foreground` |
| Serviço | ícone `Scissors`, `text-sm` |
| Cliente | `text-sm font-semibold` + telefone `text-xs text-muted-foreground` |
| Empty state | `border-2 border-dashed border-border/50`, ícone `Calendar` em círculo |
