# Tasks: Buscar Funcionário por ID

**Input**: Design documents from `/specs/021-get-employee-by-id/`  
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependência direta)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Preparar artefatos base para implementação

- [x] T001 Criar a migration `supabase/migrations/028_create_get_employee_detail.sql` para a função RPC de detalhe de funcionário
- [x] T002 Revisar e alinhar o contrato de resposta em `features/employees/types.ts` para suportar `EmployeeDetail`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Entregar a base de dados e contratos que bloqueiam a implementação do endpoint

**⚠️ CRÍTICO**: Nenhuma validação funcional da US1 deve começar antes desta fase

- [x] T003 Implementar em `supabase/migrations/028_create_get_employee_detail.sql` a função `public.get_employee_detail(p_salon_id uuid, p_employee_public_id integer)` com: filtro por `salon_id`, `public_id`, `deleted_at IS NULL`, cálculo de `total_services`, cálculo de `total_commissions` em centavos e `user_id` via `profiles.public_id` com fallback `null`
- [x] T004 Aplicar migrations pendentes via `supabase db push` para disponibilizar `get_employee_detail` no banco

**Checkpoint**: Função RPC disponível e pronta para consumo pelo Route Handler

---

## Phase 3: User Story 1 - Consultar Detalhes de um Funcionário com Métricas (Priority: P1) 🎯 MVP

**Goal**: Permitir que admin autenticado consulte `GET /api/employees/:id` e receba dados do funcionário + métricas, respeitando isolamento por salão e contrato de erros definido.

**Independent Test**: Com usuário admin autenticado, `GET /api/employees/:id` para funcionário do mesmo salão retorna 200 com `id,name,email,phone,user_id,total_services,total_commissions,created_at`; cenários inválidos retornam 400/401/403/404 conforme contrato.

### Implementation for User Story 1

- [x] T005 [US1] Adicionar `export interface EmployeeDetail` em `features/employees/types.ts` com os campos `id,name,email,phone,user_id,total_services,total_commissions,created_at`
- [x] T006 [P] [US1] Exportar `EmployeeDetail` em `features/employees/index.ts` para manter a interface pública do módulo
- [x] T007 [US1] Implementar `export async function GET(...)` em `app/api/employees/[id]/route.ts` com validação de `id` por `ParamsSchema` e resposta `400 { error: "validation_error", details: "id inválido" }` quando inválido
- [x] T008 [US1] Implementar no GET de `app/api/employees/[id]/route.ts` o fluxo de autenticação/autorização (session, profile ativo, role admin) retornando `401 unauthorized` e `403 forbidden` conforme contrato
- [x] T009 [US1] Integrar o GET de `app/api/employees/[id]/route.ts` à RPC `get_employee_detail` com parâmetros `p_salon_id` e `p_employee_public_id`, retornando `404 not_found` quando o resultado for nulo
- [x] T010 [US1] Mapear no GET de `app/api/employees/[id]/route.ts` `total_commissions` de centavos para reais (`/100`) e preservar `user_id: null` quando sem vínculo ou sem `profiles.public_id`
- [x] T011 [US1] Garantir no arquivo `app/api/employees/[id]/route.ts` que o `PUT` existente permanece funcional e sem regressões de contrato após inclusão do `GET`

**Checkpoint**: US1 funcional e testável independentemente

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Garantir estabilidade, conformidade com contrato e validação de ponta a ponta

- [x] T012 Executar `npm run build` e corrigir eventuais erros de tipagem relacionados a `app/api/employees/[id]/route.ts` e `features/employees/types.ts`
- [ ] T013 Executar a validação manual do contrato descrito em `specs/021-get-employee-by-id/quickstart.md` (200, 400, 401, 403, 404 e caso de `user_id` nulo por inconsistência)
- [x] T014 Revisar o contrato final em `specs/021-get-employee-by-id/contracts/api.md` para confirmar que implementação e documentação permanecem sincronizadas

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: pode iniciar imediatamente
- **Phase 2 (Foundational)**: depende da Phase 1 e bloqueia a US1
- **Phase 3 (US1)**: depende da conclusão da Phase 2
- **Phase 4 (Polish)**: depende da conclusão da US1

### User Story Dependencies

- **US1 (P1)**: não depende de outras user stories

### Within US1

- Contrato de tipos (`T005`) antes de finalizar mapeamento de resposta (`T010`)
- Fluxo de validação/auth (`T007`, `T008`) antes de integração RPC (`T009`)
- Preservação de compatibilidade do PUT (`T011`) após conclusão do GET

### Parallel Opportunities

- `T006` pode rodar em paralelo com `T007`/`T008`
- Em Phase 4, `T014` pode rodar em paralelo com parte de `T013` após build verde

---

## Parallel Example: User Story 1

```bash
# Em paralelo após base pronta:
Task: "T006 [P] [US1] Exportar EmployeeDetail em features/employees/index.ts"
Task: "T007 [US1] Implementar validação de id e contrato 400 no GET em app/api/employees/[id]/route.ts"
Task: "T008 [US1] Implementar auth/admin check no GET em app/api/employees/[id]/route.ts"
```

---

## Implementation Strategy

### MVP First (US1)

1. Concluir Setup + Foundational (`T001`–`T004`)
2. Entregar GET completo (`T005`–`T011`)
3. Validar build e quickstart (`T012`–`T013`)

### Incremental Delivery

1. Primeiro disponibilizar a função RPC e endpoint respondendo 200/404
2. Em seguida fechar contratos de erro e mapeamento completo (`user_id`, comissões)
3. Finalizar com validações de qualidade e alinhamento de documentação

### Notes

- Todos os cálculos de comissão devem seguir exatamente a regra da Função #20
- O endpoint deve manter isolamento multi-tenant estrito por `salon_id`
- `id` inválido sempre retorna `400 validation_error` com `details: "id inválido"`
