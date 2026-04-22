# Tasks: Buscar Cliente por ID

**Input**: Design documents from `specs/010-get-customer-detail/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências pendentes)
- **[Story]**: User story correspondente (US1)

> **⚠️ Dependência de feature**: `app/api/customers/[id]/route.ts` é criado pela feature #11 (009-update-customer).
> Se #11 ainda não foi implementada, criar o arquivo com o handler GET apenas (sem o PUT).
> Se #11 já foi implementada, adicionar `export async function GET()` ao arquivo existente.

---

## Phase 1: Setup

**Purpose**: Verificar pré-requisitos e confirmar numeração de migration

- [X] T001 Verificar se `app/api/customers/[id]/route.ts` já existe (feature #11) e determinar se deve ser criado ou atualizado
- [X] T002 Confirmar próximo número de migration disponível em `supabase/migrations/` e usar o correto (014 se feature #11 criou 013, caso contrário 013)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Migration do banco e tipos TypeScript — bloqueantes para a US1

**⚠️ CRITICAL**: A migration deve estar aplicada antes de testar o endpoint

- [X] T003 Criar migration `supabase/migrations/014_create_get_customer_detail.sql` com a função PL/pgSQL `get_customer_detail(p_customer_id uuid, p_salon_id uuid) RETURNS jsonb` conforme `data-model.md`
- [X] T004 [P] Adicionar tipos `CustomerDetailResponse` e `ServiceHistoryEntry` em `features/customers/types.ts` conforme `data-model.md`

**Checkpoint**: Migration criada e tipos definidos — implementação da US1 pode começar

---

## Phase 3: User Story 1 — Visualizar Perfil Completo de um Cliente (Priority: P1) 🎯 MVP

**Goal**: Endpoint GET `/api/customers/:id` funcional retornando perfil + métricas + histórico, com página de detalhe navegável a partir da listagem

**Independent Test**: `GET /api/customers/:id` com id válido retorna 200 com `service_history` contendo apenas atendimentos "Finalizado"; clicar no nome de um cliente na listagem navega para `/clientes/[id]`

### Implementation for User Story 1

- [X] T005 [US1] Criar ou atualizar `app/api/customers/[id]/route.ts` adicionando `export async function GET()`: validar UUID com Zod, autenticar com `createServerClient`, verificar role com `createServiceRoleClient`, chamar RPC `get_customer_detail`, mapear `total_spent / 100` e `service_history[].price / 100`, retornar 200/400/401/403/404 conforme `contracts/api.md`
- [X] T006 [P] [US1] Criar hook `features/customers/hooks/use-customer-detail.ts` com `useQuery({ queryKey: ['customer', id], staleTime: 30_000 })` chamando `GET /api/customers/:id`, lançando erros nomeados `not_found` / `fetch_error` conforme `quickstart.md`
- [X] T007 [P] [US1] Criar Client Component `features/customers/components/customer-detail.tsx`: recebe `customerId: string`, usa `useCustomerDetail`, exibe loading (Skeleton), erro (banner), e perfil completo com seções de dados pessoais, métricas (total atendimentos, valor gasto, último atendimento) e lista de entradas do `service_history` (nome do serviço, funcionário, data, preço, status), botão "Editar" que abre `EditCustomerDialog` com os dados do cliente
- [X] T008 [US1] Criar página `app/(dashboard)/clientes/[id]/page.tsx` como Server Component que renderiza `<CustomerDetail customerId={id} />` com `id` extraído do `params` (Promise) conforme `quickstart.md`
- [X] T009 [US1] Atualizar `features/customers/components/customers-list.tsx`: substituir elemento de nome do cliente por `<Link href={/clientes/${customer.id}}>` do Next.js para navegação client-side para a página de detalhe

**Checkpoint**: GET funcional, página acessível em `/clientes/[id]`, link na listagem funcionando

---

## Phase 4: Polish & Cross-Cutting Concerns

- [X] T010 Atualizar `features/customers/index.ts` exportando `CustomerDetail`, `useCustomerDetail`, `CustomerDetailResponse`, `ServiceHistoryEntry`
- [ ] T011 Validar cenários do `quickstart.md`: busca com sucesso, cliente sem agendamentos, ID inválido, cliente de outro salão, navegação listagem → detalhe

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende do Setup — **bloqueia** a US1
- **US1 (Phase 3)**: Depende da Foundational (T003 + T004 completos)
  - T005 depende de T003 (migration) e T004 (tipos)
  - T006, T007 dependem de T004 (tipos) e podem rodar em paralelo com T005
  - T008 depende de T007 (componente)
  - T009 é independente — pode rodar em paralelo com T005-T008
- **Polish (Phase 4)**: Depende da US1 completa

### Parallel Opportunities

```
Phase 2: T003 e T004 podem rodar em paralelo

Phase 3:
  T005 (handler GET) ────────────────────────────────┐
  T006 (hook) ────────────────────────────────────────┤ independentes entre si
  T007 (componente CustomerDetail) ──────────────────┤
  T009 (link na listagem) ────────────────────────────┘
  T008 (página) — depende de T007
```

---

## Implementation Strategy

### MVP (User Story 1 Apenas)

1. Completar Phase 1: Setup (confirmar numeração de migration)
2. Completar Phase 2: Foundational (T003 migration + T004 tipos)
3. **Aplicar migration no Supabase** (obrigatório antes de testar)
4. Completar Phase 3: US1 (T005-T009)
5. **VALIDAR**: Testar cenários do quickstart.md
6. Completar Phase 4: Polish

---

## Notes

- Numeração da migration depende do estado da feature #11: se 013 já foi usada para `updated_at`, usar 014
- O nome `service_name` e `employee_name` podem ser null se serviço/funcionário foi removido — o componente deve tratar null com fallback visual (ex: "Serviço removido")
- `total_spent` e `price` em `service_history` devem ser divididos por 100 (centavos → reais) no handler, nunca no frontend
- `EditCustomerDialog` no `CustomerDetail` depende da feature #11 (009-update-customer) — se não implementada, omitir o botão ou deixar como `disabled`
