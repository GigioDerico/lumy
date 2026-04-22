# Tasks: Listar Agendamentos

**Input**: Design documents from `/specs/022-list-appointments/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1, US2, US3)

> **Nota importante**: `features/appointments/components/appointments-list.tsx` já existe e serve os agendamentos de hoje. O novo componente paginated será `appointments-full-list.tsx`.

---

## Phase 1: Setup

**Purpose**: Verificar estado atual dos arquivos antes da implementação

- [x] T001 Ler `app/api/appointments/today/route.ts` para confirmar padrão GET (QuerySchema, getSpDayBoundsUTC, role check, query builder com nested selects) a ser replicado e estendido
- [x] T002 [P] Ler `features/appointments/types.ts` e `features/appointments/index.ts` para confirmar tipos existentes (Appointment, AppointmentStatus, TodayAppointmentsResponse) e exports a serem mantidos
- [x] T003 [P] Ler `features/employees/components/employees-list.tsx` para confirmar padrão de lista paginada com filtros (hook de query, tabela, paginação) a ser espelhado

---

## Phase 2: Foundational (Migration — Bloqueante)

**Purpose**: A migration DEVE ser aplicada antes de qualquer teste do handler GET que retorna `notes`

**⚠️ CRÍTICO**: O handler seleciona `notes` — sem a coluna a query retorna erro.

- [x] T004 Criar `supabase/migrations/029_appointments_add_notes.sql`: `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS notes text;`
- [x] T005 Aplicar a migration via `supabase db push` e confirmar que a coluna `notes` aparece em `appointments`

---

## Phase 3: User Story 1 — Visualizar Lista Paginada de Agendamentos (P1)

**Goal**: Admin/recepcionista autenticado faz `GET /api/appointments` sem filtros e recebe lista paginada com dados completos de cliente, serviço e funcionário.

**Independent Test Criteria**:
- `GET /api/appointments` com admin → 200 `{ page: 1, limit: 20, total: N, appointments: [...] }`
- Cada item contém `customer`, `service`, `employee`, `start_time`, `end_time`, `status`, `notes`, `created_at`
- `employee.id` é integer (`public_id`); `customer.id` e `service.id` são UUIDs
- `GET /api/appointments` sem auth → 401
- `GET /api/appointments` com recepcionista → 200 com todos agendamentos do salão
- Profissional autenticado → 200 com apenas seus próprios agendamentos (filtro automático)

### Tipos

- [x] T006 [P] [US1] Adicionar em `features/appointments/types.ts` as interfaces: `AppointmentListItem { id: string; customer: { id: string; name: string; phone: string | null }; service: { id: string; name: string; price: number; duration_minutes: number }; employee: { id: number; name: string }; start_time: string; end_time: string; status: AppointmentStatus; notes: string | null; created_at: string }`, `AppointmentsListResponse { page: number; limit: number; total: number; appointments: AppointmentListItem[] }`, `AppointmentsListFilters { page?: number; date?: string; employee_id?: string; customer_id?: string; status?: AppointmentStatus }`

### Route Handler

- [x] T007 [US1] Criar `app/api/appointments/route.ts` com `export async function GET(request: NextRequest)`: (1) auth via `createServerClient` → 401; (2) parse QuerySchema = `z.object({ page: z.coerce.number().int().min(1).default(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date deve estar no formato YYYY-MM-DD").optional(), employee_id: z.string().uuid("employee_id inválido").optional(), customer_id: z.string().uuid("customer_id inválido").optional(), status: z.enum(["Confirmado","Pendente","Finalizado","Cancelado"]).optional() })` → 400 se inválido; (3) profile via `createServiceRoleClient` → 401/403 (aceita: admin, receptionist, professional); (4) se `role === "professional"` → SELECT `employees.id WHERE user_id = user.id AND salon_id = profile.salon_id AND deleted_at IS NULL` → sobrescrever `effectiveEmployeeId`; (5) COUNT query com filtros (salon_id + deleted_at IS NULL + date bounds SP timezone + employee_id + customer_id + status); (6) DATA query com `.select("id, status, start_time, end_time, notes, created_at, customers(id, name, phone), services(id, name, duration_minutes, price), employees(public_id, name)")` + `.order("start_time", { ascending: false })` + `.range(offset, offset + 19)`; (7) map rows → AppointmentListItem (employee.id = employees.public_id); (8) retornar 200 `{ page, limit: 20, total, appointments }`; helper `getDateBoundsUTC(date)` converte YYYY-MM-DD para bounds UTC no fuso America/Sao_Paulo (mesmo padrão de `today/route.ts`)

### Hook React Query

- [x] T008 [P] [US1] Criar `features/appointments/hooks/use-appointments.ts` com `useAppointments(filters?: AppointmentsListFilters)` usando `useQuery` do React Query v5: `queryKey: ["appointments", "list", filters ?? {}]`; `staleTime: 30_000`; `queryFn` chama `fetch("/api/appointments?" + new URLSearchParams(Object.entries(filters ?? {}).filter(([,v]) => v !== undefined).map(([k,v]) => [k, String(v)])))` e retorna `AppointmentsListResponse`; trata !ok com throw

### Componente UI (lista paginada)

- [x] T009 [US1] Criar `features/appointments/components/appointments-full-list.tsx` (novo componente, não sobrescreve o existente `appointments-list.tsx`): (1) aceita `initialDate?: string` como prop; (2) estado local: `page`, `date` (DatePicker shadcn ou input type="date"), `status` (Select shadcn com opções: todos, Confirmado, Pendente, Finalizado, Cancelado); (3) usa `useAppointments({ page, date, status })` para buscar dados; (4) tabela com colunas: Cliente (nome + telefone), Serviço (nome + duração), Funcionário (nome), Horário (start_time formatado SP), Status (badge colorido), Observações (notes truncado); (5) status badges: `bg-primary/10 text-primary` (Confirmado), `bg-amber-500/10 text-amber-600` (Pendente), `bg-emerald-500/10 text-emerald-700` (Finalizado), `bg-destructive/10 text-destructive` (Cancelado) — mesmo padrão do `appointments-list.tsx` existente; (6) paginação: botões Anterior/Próximo com contagem "Página X de Y"; (7) estado vazio: "Nenhum agendamento encontrado para os filtros selecionados"; (8) loading: Skeleton shadcn; (9) Lumy Design System: `bg-muted` (Cream) para header da tabela, `border-border` (Warm Border), `text-muted-foreground` (Slate), font Inter via `font-sans`

### Index e Integração

- [x] T010 [US1] Adicionar em `features/appointments/index.ts`: `export { AppointmentsFullList } from "./components/appointments-full-list"`, `export { useAppointments } from "./hooks/use-appointments"` e nos tipos: `AppointmentListItem`, `AppointmentsListResponse`, `AppointmentsListFilters`

---

## Phase 4: User Story 2 — Filtrar por Data (P2)

**Goal**: Filtro por data já integrado no componente da US1. Esta fase valida e expõe o filtro de data na página de agendamentos.

**Independent Test Criteria**:
- `GET /api/appointments?date=2026-04-19` retorna apenas agendamentos daquele dia (fuso SP)
- Data inválida `date=19-04-2026` → 400 validation_error
- Filtro de data no componente atualiza a lista ao mudar

### Integração na página

- [x] T011 [US2] Verificar se existe página de agendamentos (`app/(dashboard)/agendamentos/page.tsx` ou equivalente) e integrar o `AppointmentsFullList` com `initialDate` = data de hoje; se a página não existir, criar `app/(dashboard)/agendamentos/page.tsx` com `import { AppointmentsFullList } from "@/features/appointments"` renderizando o componente com data padrão = hoje

---

## Phase 5: User Story 3 — Filtrar por Funcionário, Cliente ou Status (P3)

**Goal**: Filtros adicionais (employee_id, customer_id, status) já implementados no handler da US1. Esta fase valida o acesso do perfil "professional" e os filtros combinados.

**Independent Test Criteria**:
- Profissional autenticado → lista automática dos próprios agendamentos, sem depender de query param
- Profissional que passa `employee_id` diferente → filtro ignorado, vê apenas os próprios
- `GET /api/appointments?status=Confirmado` → apenas confirmados
- Filtros combinados `date + status` → interseção correta

### Validação de acesso professional

- [x] T012 [US3] Ler `features/appointments/hooks/use-appointments.ts` e verificar que o hook não passa `employee_id` hardcoded — o filtro automático é aplicado apenas no servidor (handler); adicionar, se necessário, lógica no `AppointmentsFullList` para ocultar o filtro de `employee_id` quando o usuário logado for "professional" (detectado via hook de perfil ou context)

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T013 Verificar tipagem TypeScript: sem `any` implícito em `app/api/appointments/route.ts`, `use-appointments.ts` e `appointments-full-list.tsx`; confirmar que `employee.id` é `number` (não string) na resposta mapeada; confirmar que `price` permanece em centavos (integer) na response
- [ ] T014 Testar manualmente os 12 cenários do `quickstart.md`: lista sem filtros (admin), filtro por data, paginação, filtro por status, filtros combinados, profissional vê apenas próprios, profissional + data, data inválida (400), employee_id UUID inválido (400), salão sem agendamentos (lista vazia), sem auth (401), UI completa

---

## Dependencies

```
T001 ──┐
T002 ──┼──▶ T004 ──▶ T005 (migration aplicada)
T003 ──┘                 │
                         ▼
         T006 [P] ──▶ T007 ──▶ T008 [P] ──▶ T009 ──▶ T010
                                                        │
                                              T011 [US2]─┤
                                              T012 [US3]─┤
                                                         ▼
                                              T013 ──▶ T014
```

## Parallel Execution

```
[T001] Ler today/route.ts   [T002] Ler types/index   [T003] Ler employees-list
              ↓                      ↓                         ↓
         [T004] Migration 029
                    ↓
              [T005] supabase db push
                    ↓
    [T006] types.ts [P]     [T007] handler GET     [T008] hook [P]
                                   ↓                      ↓
                               [T009] appointments-full-list.tsx
                                   ↓
                               [T010] index.ts
                                   ↓
                    [T011] página  [T012] professional filter
                                   ↓
                    [T013] type check  [T014] testes manuais
```

## Implementation Strategy

**Bloqueante**: T004–T005 (migration 029) devem ser concluídas antes de qualquer teste do GET (coluna `notes` necessária).  
**MVP**: T001–T010 entrega API completa + hook + componente + exports — US1 funcionando.  
**US2 (data)**: T011 — integração na página com filtro de data pré-configurado.  
**US3 (filtros avançados)**: T012 — apenas validação do comportamento de professional.  
**Validação**: T013–T014 antes do PR.

**Estimativa total**: ~2,5h (conforme spec original).
