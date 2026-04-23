# Tasks: Buscar Disponibilidade

**Input**: Design documents from `/specs/029-availability-slots/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1, US2)

> **Nota**: Sem migrations — esta feature é somente leitura (GET). Nenhuma migration bloqueante.

---

## Phase 1: Setup

**Purpose**: Verificar estado atual dos arquivos antes da implementação

- [X] T001 Ler `app/api/appointments/route.ts` para confirmar padrão de auth → profile → query builder a ser replicado no handler GET
- [X] T002 [P] Ler `features/appointments/types.ts` para confirmar tipos existentes antes de adicionar `AvailabilitySlot`, `AvailabilityResponse`, `AvailabilityFilters`
- [X] T003 [P] Ler `features/appointments/hooks/use-appointments.ts` para confirmar padrão de hook React Query v5 (`useQuery`, `queryKey`, `staleTime`) a ser espelhado em `use-availability.ts`

---

## Phase 2: Foundational

**Purpose**: Sem blocking prerequisites — não há migration. Esta fase é omitida; implementação começa direto na US1.

---

## Phase 3: User Story 1 — Consultar Slots Disponíveis de um Funcionário (P1)

**Goal**: Usuário autenticado fornece `employee_id` e `date` e recebe lista de slots livres calculados contra os agendamentos do dia.

**Independent Test Criteria**:
- `GET /api/availability?employee_id=3&date=2026-04-25` → 200 com `available_slots` não sobrepostos a agendamentos ativos
- `GET /api/availability?employee_id=3&date=2026-04-25` sem auth → 401
- `GET /api/availability` sem `employee_id` → 400 `validation_error`
- `GET /api/availability?employee_id=999&date=2026-04-25` (outro salão) → 404
- `GET /api/availability?employee_id=3&date=2026-04-25&service_id=uuid` → slots com `duration_minutes` do serviço

### Tipos

- [X] T004 [P] [US1] Adicionar em `features/appointments/types.ts`: `AvailabilitySlot { start_time: string; end_time: string; duration_minutes: number }`, `AvailabilityResponse { employee_id: number; employee_name: string; date: string; available_slots: AvailabilitySlot[]; total_available: number }`, `AvailabilityFilters { employee_id: number; date: string; service_id?: string; duration_minutes?: number }`

### Route Handler

- [X] T005 [US1] Criar `app/api/availability/route.ts` com `export async function GET(request: NextRequest)`: (1) auth via `createServerClient` → 401; (2) parse `QuerySchema = z.object({ employee_id: z.coerce.number().int().min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), service_id: z.string().uuid().optional(), duration_minutes: z.coerce.number().int().min(1).default(45) })` → 400 se inválido; (3) profile via `createServiceRoleClient` → 401/403; (4) buscar employee `SELECT id, name FROM employees WHERE public_id = employee_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → 404 se não encontrado; (5) se `service_id` → buscar `SELECT duration_minutes FROM services WHERE id = service_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → 404 `service_not_found` se não encontrado; usar `service.duration_minutes`; (6) definir `dayStart = new Date("YYYY-MMT09:00:00-03:00")` e `dayEnd = new Date("YYYY-MMT18:00:00-03:00")`; (7) buscar agendamentos bloqueantes: `SELECT start_time, end_time FROM appointments WHERE employee_id = employee.id AND salon_id = profile.salon_id AND deleted_at IS NULL AND status != 'Cancelado' AND start_time >= dayStart AND start_time < dayEnd ORDER BY start_time ASC`; (8) gerar slots via `generateSlots(dayStart, dayEnd, durationMs, busy)` — loop com `current = dayStart`, passo 15min, descarta se `slotEnd > dayEnd` ou overlap com busy; (9) retornar 200 `AvailabilityResponse`; incluir funções puras `buildDayBounds(date)`, `hasOverlap(slotStart, slotEnd, busy)`, `generateSlots(...)` no mesmo arquivo

### Hook React Query

- [X] T006 [P] [US1] Criar `features/appointments/hooks/use-availability.ts` com `useAvailability(filters: AvailabilityFilters)` usando `useQuery` do React Query v5: `queryKey: ["availability", filters]`; `staleTime: 0` (disponibilidade sempre fresca); `enabled: Boolean(filters.employee_id && filters.date)`; `queryFn` chama `fetch("/api/availability?" + new URLSearchParams(...))` e retorna `AvailabilityResponse`; trata !ok com throw

### Index e Integração

- [X] T007 [P] [US1] Adicionar em `features/appointments/index.ts`: `export { useAvailability } from "./hooks/use-availability"` e nos tipos: `AvailabilitySlot`, `AvailabilityResponse`, `AvailabilityFilters`

---

## Phase 4: User Story 2 — Consultar Disponibilidade com Duração Personalizada (P2)

**Goal**: Sem `service_id`, o parâmetro `duration_minutes` (ou padrão 45min) é usado para calcular slots. Já coberto pelo handler da US1 — esta fase valida os cenários específicos.

**Independent Test Criteria**:
- `GET /api/availability?employee_id=3&date=2026-04-25` (sem duration) → slots de 45min
- `GET /api/availability?employee_id=3&date=2026-04-25&duration_minutes=60` → slots de 60min
- `GET /api/availability?employee_id=3&date=2026-04-25&duration_minutes=0` → 400
- `GET /api/availability?employee_id=3&date=2026-04-25&service_id=uuid&duration_minutes=120` → slots com duração do serviço (não 120)

### Validação

- [X] T008 [US2] Verificar em `app/api/availability/route.ts` que: (a) `duration_minutes` default é 45 quando ausente; (b) `service_id` tem prioridade sobre `duration_minutes` quando ambos fornecidos; (c) `duration_minutes=0` é rejeitado pelo Zod schema (`.min(1)`); ajustar se necessário

---

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T009 Verificar tipagem TypeScript: `npx tsc --noEmit` sem erros; confirmar sem `any` implícito em `route.ts`, `use-availability.ts` e `types.ts`; confirmar que `employee_id` na resposta é `number` (não string)
- [X] T010 Testar manualmente os 14 cenários do `quickstart.md`

---

## Dependencies

```
T001 ──┐
T002 ──┼──▶ T004 [P] ──▶ T005 ──▶ T008
T003 ──┘         T006 [P] ──┘
                 T007 [P] ──┘
                                   ↓
                             T009 ──▶ T010
```

## Parallel Execution

```
[T001] Ler appointments/route.ts   [T002] Ler types.ts   [T003] Ler use-appointments.ts
              ↓                           ↓                         ↓
    [T004] types.ts [P]    [T005] handler GET    [T006] hook [P]    [T007] index.ts [P]
                                   ↓
                            [T008] validar US2
                                   ↓
                    [T009] type check  →  [T010] testes manuais
```

## Implementation Strategy

**MVP**: T001–T007 entrega a API completa + hook — US1 e US2 funcionando (o handler já trata ambos os casos de duração).  
**Validação US2**: T008 — verificação rápida dos cenários de `duration_minutes`.  
**Validação final**: T009–T010 — type check e testes manuais.

**Estimativa total**: ~1,5h (lógica pura em memória, sem migrations, sem componentes UI).
