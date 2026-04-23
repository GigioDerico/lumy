# Tasks: Listar Serviços do Dia (034)

**Input**: Design documents from `specs/034-staff-services-today/`
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

**Organization**: Tasks grouped by user story. Feature é somente leitura — sem migrations.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story correspondente (US1, US2)

---

## Phase 1: Setup (Leitura de Contexto)

**Purpose**: Ler os arquivos existentes que serão modificados ou servem de referência para o padrão do projeto.

- [X] T001 [P] Ler `features/commands/types.ts` para entender tipos existentes antes de adicionar StaffServiceItem e StaffServicesTodayResponse
- [X] T002 [P] Ler `features/commands/index.ts` para entender exports existentes antes de modificar
- [X] T003 [P] Ler `app/api/commands/open/route.ts` como referência de padrão de Route Handler no módulo commands

---

## Phase 2: Foundational (Pré-requisitos Bloqueantes)

**Purpose**: Tipos TypeScript compartilhados — bloqueiam tanto o Route Handler quanto o hook.

**⚠️ CRÍTICO**: Deve estar completo antes das fases de user story.

- [X] T004 Adicionar interfaces `StaffServiceItem` e `StaffServicesTodayResponse` em `features/commands/types.ts`

**Checkpoint**: Tipos compilam sem erros → fases de user story podem começar.

---

## Phase 3: User Story 1 — Profissional consulta os próprios serviços (Priority: P1) 🎯 MVP

**Goal**: Endpoint GET retorna serviços do dia do funcionário autenticado como professional; hook React Query para consumo no cliente.

**Independent Test**: Chamar `GET /api/staff/3/services-today` com sessão do profissional public_id=3 e verificar lista, `total_services` e `total_value` corretos (quickstart Cenários 1, 2, 5, 6, 7, 8, 9).

### Implementation for User Story 1

- [X] T005 [US1] Criar `app/api/staff/[id]/services-today/route.ts` com:
  - `ParamsSchema` (Zod: `id` coerce.number().int().min(1))
  - `getSpToday()` helper (offset fixo -03:00)
  - Fluxo: auth → parse params → profile → employee lookup (public_id + salon_id + deleted_at IS NULL) → access control para `professional` (employee.user_id === user.id → 403) → query cashier_ticket_items com JOINs (services, cashier_tickets, customers) filtrada por employee_id + janela do dia + deleted_at IS NULL, ORDER BY created_at ASC → calcular totais (price centavos / 100) → 200 StaffServicesTodayResponse
- [X] T006 [US1] Criar `features/commands/hooks/use-staff-services-today.ts` com hook `useStaffServicesToday(employeeId: number)` usando React Query v5 (`queryKey: ["staff", "services-today", employeeId]`, `staleTime: 30_000`, `enabled: Boolean(employeeId)`)
- [X] T007 [US1] Adicionar exports `useStaffServicesToday`, `StaffServiceItem`, `StaffServicesTodayResponse` em `features/commands/index.ts`

**Checkpoint**: US1 testável independentemente — profissional vê os próprios serviços; 401/400/403/404 funcionam.

---

## Phase 4: User Story 2 — Admin/Recepcionista consulta serviços de qualquer funcionário (Priority: P2)

**Goal**: Admin e receptionist podem consultar qualquer funcionário do salão sem restrição de `user_id`.

**Independent Test**: Chamar `GET /api/staff/3/services-today` com sessão admin e verificar 200 com dados do funcionário (quickstart Cenários 3, 4).

### Implementation for User Story 2

- [X] T008 [US2] Verificar e validar no Route Handler `app/api/staff/[id]/services-today/route.ts` que o bloco de controle de acesso salta a verificação `user_id` quando `profile.role` é `admin` ou `receptionist`, retornando 200 com os dados do funcionário (implementado em T005; esta task é de revisão e validação explícita do branch de autorização)

**Checkpoint**: US1 + US2 testáveis — admin/receptionist passam sem 403; profissional ainda bloqueado para outros.

---

## Phase 5: Polish & Validação

**Purpose**: Garantir qualidade e conformidade antes de encerrar a feature.

- [X] T009 [P] Executar `npx tsc --noEmit` na raiz do projeto e corrigir erros de tipo, se houver
- [ ] T010 Validar manualmente os cenários do quickstart.md: Cenários 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — pode iniciar imediatamente
- **Foundational (Phase 2)**: Depende de Phase 1 — bloqueia US1 e US2
- **US1 (Phase 3)**: Depende de Phase 2
- **US2 (Phase 4)**: Depende de Phase 3 (verifica o handler criado em T005)
- **Polish (Phase 5)**: Depende de todas as fases anteriores

### Within Each Phase

- T005 → T006 → T007 (sequencial: route handler primeiro, depois hook, depois exports)
- T009 e T010 paralelizáveis entre si

### Parallel Opportunities

- T001, T002, T003 em paralelo (Phase 1)
- T009 em paralelo com T010 (Phase 5)

---

## Parallel Example: Phase 1

```bash
# Rodar leituras de contexto em paralelo:
Read: features/commands/types.ts
Read: features/commands/index.ts
Read: app/api/commands/open/route.ts
```

---

## Implementation Strategy

### MVP (US1 — Profissional consulta os próprios serviços)

1. Phase 1: Setup (leitura de contexto)
2. Phase 2: Foundational (tipos)
3. Phase 3: US1 (handler + hook + exports)
4. **STOP e VALIDAR**: Cenários 1, 2, 5, 6, 7, 8, 9 do quickstart.md
5. Avançar para US2

### Entrega Incremental

1. Phase 1 + 2 → Tipos prontos
2. Phase 3 → US1 funcional → Testar profissional
3. Phase 4 → US2 funcional → Testar admin/receptionist
4. Phase 5 → TypeScript + quickstart completo

---

## Notes

- Sem migrations — feature somente leitura
- `price` em `cashier_ticket_items` é inteiro (centavos) → dividir por 100 na resposta
- `getSpToday()` usa offset fixo `-03:00` (Brasil sem horário de verão desde 2019)
- Supabase JS client com `.select()` e sintaxe de related tables para os JOINs aninhados
- Profissional: verificar `employee.user_id === user.id` após lookup do employee
- Admin/receptionist: pular verificação de `user_id`
