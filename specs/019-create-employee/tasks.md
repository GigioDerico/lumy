# Tasks: Criar Funcionário

**Input**: Design documents from `/specs/019-create-employee/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Verificar estado atual dos arquivos antes da implementação

- [x] T001 Ler `app/api/employees/route.ts` para confirmar estrutura existente (GET handler da feature 018) e tipos já declarados (`ProfileRow`, `QuerySchema`)
- [x] T002 [P] Ler `app/api/customers/route.ts` para confirmar padrão POST (CreateSchema, email duplicate check, INSERT) a ser replicado
- [x] T003 [P] Ler `features/customers/components/new-customer-dialog.tsx` e `features/customers/hooks/use-create-customer.ts` para confirmar padrão de Dialog + hook a ser espelhado

---

## Phase 2: Foundational (Migrations — Bloqueantes)

**Purpose**: As migrations DEVEM ser aplicadas antes de qualquer teste do handler POST

- [x] T004 Criar `supabase/migrations/025_add_public_id_to_profiles.sql`: `ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS public_id integer GENERATED ALWAYS AS IDENTITY;` + `CREATE UNIQUE INDEX IF NOT EXISTS profiles_public_id_idx ON public.profiles (public_id);`
- [x] T005 Criar `supabase/migrations/026_employees_user_id_unique.sql`: `CREATE UNIQUE INDEX IF NOT EXISTS employees_user_id_unique_idx ON public.employees (user_id) WHERE deleted_at IS NULL;`
- [x] T006 Aplicar as 2 migrations via `supabase db push` e confirmar sucesso

---

## Phase 3: User Story 1 — Cadastrar um Novo Funcionário no Salão (P1)

**Goal**: Admin autenticado faz POST /api/employees com nome (obrigatório) + campos opcionais → funcionário criado e retornado com 201; Dialog de criação disponível na página /funcionarios.

**Independent Test Criteria**:
- `POST /api/employees { name: "Ana Paula" }` com admin → 201 `{ id, name, email: null, phone: null, created_at }`
- `{ name: "Ab" }` → 400 validation_error
- `{ name: "X", email: "inválido" }` → 400 validation_error
- `{ name: "X", email: "duplicado@salão" }` → 409 duplicate_email
- `{ name: "X", user_id: 999 }` (inexistente) → 422 user_not_found
- `{ name: "X", user_id: 5 }` (já vinculado) → 409 duplicate_user
- Recepcionista → 403; sem auth → 401
- Dialog fecha e lista atualiza após criação bem-sucedida

### Tipos

- [x] T007 [P] [US1] Adicionar em `features/employees/types.ts` as interfaces: `CreateEmployeePayload { name: string; email?: string; phone?: string; user_id?: number }` e `CreatedEmployee { id: number; name: string; email: string | null; phone: string | null; created_at: string }`

### Route Handler

- [x] T008 [US1] Adicionar em `app/api/employees/route.ts` o schema `CreateEmployeeSchema = z.object({ name: z.string().min(3,"nome deve ter ao menos 3 caracteres").max(255).transform(s => s.trim()), email: z.string().email("e-mail inválido").optional(), phone: z.string().regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido").optional(), user_id: z.number().int().min(1).optional() })` e implementar `export async function POST(request: NextRequest)`: (1) auth via `createServerClient`; (2) parse body com `CreateEmployeeSchema`; (3) profile via `createServiceRoleClient` + check `role === "admin"`; (4) se `email` → SELECT em `employees` por `salon_id + email + deleted_at IS NULL` → 409 `duplicate_email`; (5) se `user_id` → SELECT em `profiles` por `public_id` → 422 `user_not_found` se ausente; SELECT em `employees` por `user_id + deleted_at IS NULL` → 409 `duplicate_user`; (6) INSERT em `employees` com `salon_id, name, email, phone, user_id` resolvido → SELECT `public_id, name, email, phone, created_at`; (7) retornar `{ id: public_id, name, email, phone, created_at }` com status 201

### Hook React Query

- [x] T009 [P] [US1] Criar `features/employees/hooks/use-create-employee.ts` com `useCreateEmployee()` usando `useMutation` do React Query v5: `mutationFn` chama `fetch("/api/employees", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })`; trata status 400 → `"validation_error"`, 401 → `"unauthorized"`, 403 → `"forbidden"`, 409 → `res.json().error` (`"duplicate_email"` ou `"duplicate_user"`), 422 → `"user_not_found"`, !ok → `"create_employee_error"`; `onSuccess` invalida `queryKey: ["employees"]`

### Dialog UI

- [x] T010 [US1] Criar `features/employees/components/new-employee-dialog.tsx` espelhando `new-customer-dialog.tsx`: (1) trigger `<Button>` com `<UserPlus className="size-4" />` + "Novo Funcionário" usando `bg-primary text-primary-foreground` (Plum-600, Lumy Design System); (2) `<Dialog>` do shadcn com título "Novo Funcionário"; (3) campos com react-hook-form + Zod resolver: Nome (obrigatório, min 3), E-mail (opcional), Telefone (opcional), ID do Usuário (optional, number, label "ID do Usuário (opcional)"); (4) `<Input>` do shadcn para todos os campos; (5) mensagens de erro inline via `errors.fieldName.message`; (6) tratar erros de servidor com `setError("root", { message: ... })` para `duplicate_email`, `duplicate_user`, `user_not_found`; (7) `reset()` + `setOpen(false)` no `onSuccess`; (8) fonte Inter via `font-sans`, bordas `border-border` (Warm Border), erros em `text-destructive`

### Index e Integração

- [x] T011 [US1] Adicionar em `features/employees/index.ts`: `export { NewEmployeeDialog } from "./components/new-employee-dialog"` e `export { useCreateEmployee } from "./hooks/use-create-employee"` e nos tipos: `CreateEmployeePayload`, `CreatedEmployee`
- [x] T012 [US1] Modificar `features/employees/components/employees-list.tsx` para importar `NewEmployeeDialog` e renderizar o botão de criação no header da listagem (junto ao campo de busca, lado direito), seguindo o padrão de `customers-list.tsx`

---

## Phase 4: Polish & Cross-Cutting Concerns

- [x] T013 Verificar tipagem TypeScript: sem `any` implícito em `route.ts` (handler POST), `use-create-employee.ts` e `new-employee-dialog.tsx`; confirmar que `user_id` no body é `number | undefined` (não string)
- [ ] T014 Testar manualmente os 8 cenários do `quickstart.md`: criação mínima, completa com user_id, nome inválido, e-mail duplicado, user_id inexistente, user_id duplicado, recepcionista 403, sem auth 401

---

## Dependencies

```
T001 ──┐
T002 ──┼──▶ T004 ──▶ T005 ──▶ T006 (migrations aplicadas)
T003 ──┘                          │
                                  ▼
              T007 [P] ──▶ T008 ──▶ T013 ──▶ T014
              T009 [P] ──▶ T011
              T010    ──▶ T011
                         T012 ──▶ T014
```

## Parallel Execution — US1

```
[T001] Ler route.ts       [T002] Ler customers/route.ts   [T003] Ler dialogs/hooks
         ↓                          ↓                              ↓
[T004] Migration 025      [T005] Migration 026
                                   ↓
                           [T006] supabase db push
                                   ↓
    [T007] types.ts [P]  [T008] handler POST  [T009] hook [P]  [T010] dialog
                                   ↓                 ↓              ↓
                               [T011] index.ts (consolida tudo)
                                   ↓
                               [T012] employees-list.tsx (integração)
                                   ↓
                    [T013] type check  [T014] testes manuais
```

## Implementation Strategy

**Bloqueante**: T004–T006 (migrations) devem ser concluídas antes de qualquer teste do POST.  
**MVP**: T001–T012 entrega feature completa (API + Dialog + integração na lista).  
**Validação**: T013–T014 antes do PR.

**Estimativa total**: ~1.5h (conforme spec original).
