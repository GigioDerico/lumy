# Tasks: Agendamentos do Dia

**Input**: Design documents from `specs/005-appointments-today/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

**Organization**: Tarefas agrupadas por user story para implementação e teste independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story a que a tarefa pertence (US1, US2, US3)

---

## Phase 1: Setup (Estrutura de diretórios)

**Purpose**: Criar a estrutura de diretórios necessária para a feature

- [x] T001 Criar diretórios `features/appointments/hooks/`, `features/appointments/components/`, e `app/api/appointments/today/`

---

## Phase 2: Foundational (Tipos TypeScript compartilhados)

**Purpose**: Definir tipos TypeScript que todas as user stories dependem

**⚠️ CRÍTICO**: Nenhuma user story pode começar sem este phase

- [x] T002 Criar `features/appointments/types.ts` com `AppointmentStatus`, `AppointmentCustomer`, `AppointmentService`, `AppointmentEmployee`, `Appointment`, `TodayAppointmentsResponse`, `TodayAppointmentsFilters` conforme data-model.md

**Checkpoint**: Tipos prontos — implementação das user stories pode começar

---

## Phase 3: User Story 1 — Consultar Agenda do Dia (Priority: P1) 🎯 MVP

**Goal**: Endpoint autenticado que retorna todos os agendamentos do dia do salão, com UI conectada exibindo lista completa

**Independent Test**: `curl http://localhost:3001/api/appointments/today -H "Cookie: <session>"` → `{ "count": N, "appointments": [...] }` com cliente, serviço, colaborador, horário e status

### Implementação US1

- [x] T003 [US1] Criar `app/api/appointments/today/route.ts` — GET handler: verifica sessão (401), verifica role admin/professional/receptionist (403), chama `getSpDayBoundsUTC()`, consulta Supabase com nested select (`customers`, `services`, `employees`), filtra por `salon_id`, exclui `deleted_at IS NOT NULL`, mapeia price de centavos para reais, retorna `{ count, appointments }` ordenado por `start_time` ascendente
- [x] T004 [P] [US1] Criar `features/appointments/hooks/use-today-appointments.ts` — `useTodayAppointments(filters?: TodayAppointmentsFilters)` com `useQuery({ queryKey: ['appointments', 'today', filters], staleTime: 30_000 })`, fetch para `/api/appointments/today` com query params opcionais, throws nomeados para 401/403/outros
- [x] T005 [P] [US1] Criar `features/appointments/components/appointments-list.tsx` — Client Component com estado loading (3x `Skeleton h-16 rounded-xl`), error (banner com mensagem), empty (`border-2 border-dashed border-border/50`, ícone `Calendar` em círculo `bg-muted rounded-full size-10`) e lista (`rounded-2xl border border-border/60 bg-card shadow-sm`); cada linha com Clock (horário `text-sm font-semibold text-primary`), nome do cliente (`text-sm font-semibold`), telefone (`text-xs text-muted-foreground`), serviço com ícone `Scissors`, colaborador com ícone `UserCircle`, badge de status (`rounded-full px-2 py-0.5 text-xs font-semibold` com cores Lumy por status); usar design tokens do quickstart.md
- [x] T006 [US1] Atualizar `app/(dashboard)/agenda/page.tsx` — substituir lista mock por `<AppointmentsList />` mantendo o header "Próximos horários" e o botão "Ver semana"; page permanece Server Component, `AppointmentsList` é Client Component

**Checkpoint**: US1 completa — lista real de agendamentos do dia visível na página Agenda

---

## Phase 4: User Story 2 — Filtrar por Colaborador (Priority: P2)

**Goal**: Endpoint aceita `?employee_id=<uuid>` e retorna somente agendamentos do colaborador indicado; isolamento multi-tenant garantido

**Independent Test**: `curl "http://localhost:3001/api/appointments/today?employee_id=<uuid>"` → somente agendamentos do colaborador; UUID inválido → 400; UUID de outro salão → `{ count: 0, appointments: [] }`

### Implementação US2

- [x] T007 [US2] Adicionar validação Zod de `employee_id` (UUID v4) em `app/api/appointments/today/route.ts` — retornar `{ error: "invalid_employee_id", message: "..." }` 400 para UUID inválido; aplicar `.eq('employee_id', employeeId)` na query Supabase quando presente; isolamento garantido pela cláusula `salon_id` já existente
- [x] T008 [US2] Verificar que `use-today-appointments.ts` constrói `?employee_id=<uuid>` nos query params quando `filters.employee_id` está presente

**Checkpoint**: US2 completa — filtro por colaborador funcional com isolamento multi-tenant

---

## Phase 5: User Story 3 — Filtrar por Status (Priority: P2)

**Goal**: Endpoint aceita `?status=Confirmado|Pendente|Finalizado|Cancelado`; status inválido retorna 400 descritivo

**Independent Test**: `curl "http://localhost:3001/api/appointments/today?status=Pendente"` → somente agendamentos pendentes; `?status=Foo` → 400 `{ "error": "invalid_status" }`

### Implementação US3

- [x] T009 [US3] Adicionar validação Zod de `status` (enum `Confirmado|Pendente|Finalizado|Cancelado`) em `app/api/appointments/today/route.ts` — retornar `{ error: "invalid_status", message: "Status deve ser um de: Confirmado, Pendente, Finalizado, Cancelado" }` 400 para valor inválido; aplicar `.eq('status', status)` na query Supabase quando presente
- [x] T010 [US3] Verificar que `use-today-appointments.ts` constrói `?status=<value>` nos query params quando `filters.status` está presente

**Checkpoint**: US3 completa — filtro por status funcional com validação

---

## Phase 6: Polish & Exports

**Purpose**: Exportações públicas, validação final e qualidade

- [x] T011 Criar `features/appointments/index.ts` — exportar `AppointmentsList`, `useTodayAppointments`, e todos os tipos de `types.ts`
- [x] T012 [P] Executar validação do quickstart.md — testar os 5 cenários curl (sem auth → 401, com auth → 200, filtro status válido → 200, status inválido → 400, employee_id inválido → 400)
- [x] T013 [P] Executar `tsc --noEmit` no projeto para confirmar zero erros TypeScript

---

## Dependencies & Execution Order

### Dependências de Phase

- **Setup (Phase 1)**: Sem dependências — começa imediatamente
- **Foundational (Phase 2)**: Depende do Phase 1 — bloqueia todas as user stories
- **US1 (Phase 3)**: Depende do Phase 2
- **US2 (Phase 4)**: Depende do Phase 3 (route.ts criado em T003)
- **US3 (Phase 5)**: Depende do Phase 3 (route.ts criado em T003) — pode rodar em paralelo com US2
- **Polish (Phase 6)**: Depende de US1 + US2 + US3

### Dependências dentro de US1

- T003 (route) → deve ser criado antes de T004 e T005 (que fazem fetch para ele)
- T004 [P] e T005 [P] podem rodar em paralelo (arquivos diferentes)
- T006 (page) → depende de T005 (AppointmentsList precisa existir)

### Oportunidades de Paralelismo

- T004 e T005 em US1 podem rodar em paralelo
- T007 (US2) e T009 (US3) podem rodar em paralelo (ambos editam route.ts porém após T003 estar completo — rodar sequencialmente por segurança)
- T012 e T013 no Polish podem rodar em paralelo

---

## Parallel Example: User Story 1

```bash
# Após T003 (route.ts) estar completo, lançar em paralelo:
Task: "T004 — Criar features/appointments/hooks/use-today-appointments.ts"
Task: "T005 — Criar features/appointments/components/appointments-list.tsx"

# Após T004 e T005:
Task: "T006 — Atualizar app/(dashboard)/agenda/page.tsx"
```

---

## Implementation Strategy

### MVP (User Story 1 apenas)

1. Completar Phase 1: Setup
2. Completar Phase 2: Foundational (CRÍTICO — bloqueia todas as stories)
3. Completar Phase 3: US1 (T003 → T004+T005 em paralelo → T006)
4. **PARAR E VALIDAR**: Testar lista real na página Agenda
5. Deploy/demo se pronto

### Entrega Incremental

1. Setup + Foundational → base pronta
2. US1 → lista de agendamentos do dia visível → **MVP!**
3. US2 → filtro por colaborador funcional
4. US3 → filtro por status funcional
5. Polish → exports + TypeScript check

---

## Notes

- [P] = arquivos diferentes, sem dependências entre si
- Route Handler (T003) deve ser implementado antes do hook (T004) para evitar 404 durante desenvolvimento
- O Schema Zod para `employee_id` e `status` pode ser escrito no mesmo `route.ts` em T003 e expandido em T007/T009, ou implementado todo de uma vez em T003 — ambas estratégias são válidas
- Usar `createServerClient()` (cookies) para auth e `createServiceRoleClient()` para a query de dados conforme o padrão estabelecido em `features/dashboard/`
- Verificar `node_modules/next/dist/docs/` antes de escrever o Route Handler (AGENTS.md)
