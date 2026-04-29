# Tasks: Atualizar Funcionário

**Input**: Design documents from `/specs/020-update-employee/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Verificar estado atual dos arquivos antes da implementação

- [x] T001 Ler `app/api/services/[id]/route.ts` para confirmar padrão `UpdateServiceSchema` (campos opcionais + `.refine()` ao-menos-um) e fluxo PUT (auth → profile → validação → email check → UPDATE com spread condicional → 404 se vazio)
- [x] T002 [P] Ler `features/customers/components/edit-customer-dialog.tsx` e `features/customers/hooks/use-update-customer.ts` para confirmar padrão de Dialog de edição + hook a ser espelhado
- [x] T003 [P] Verificar se diretório `app/api/employees/[id]/` existe via Bash (`ls app/api/employees/` do repo root) e confirmar que `route.ts` ainda não existe nele

---

## Phase 2: Foundational (Migration — Bloqueante)

**Purpose**: A migration DEVE ser aplicada antes de qualquer teste do handler PUT

**⚠️ CRÍTICO**: O handler PUT retorna `updated_at` na resposta; sem a coluna a query falha.

- [x] T004 Criar `supabase/migrations/027_employees_add_updated_at.sql`: `ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();` + `CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();` (a função `set_updated_at()` já existe desde migration 001)
- [x] T005 Aplicar a migration via `supabase db push` e confirmar que a coluna `updated_at` aparece em `employees`

---

## Phase 3: User Story 1 — Editar Dados de um Funcionário (P1)

**Goal**: Admin autenticado faz `PUT /api/employees/:id` com ao menos um campo (name/email/phone) → funcionário atualizado e retornado com 200; Dialog de edição disponível por linha na tabela de funcionários.

**Independent Test Criteria**:
- `PUT /api/employees/9 { name: "Michelle Silva" }` → 200 `{ id: 9, name: "Michelle Silva", email: <inalterado>, phone: <inalterado>, updated_at }`
- `PUT /api/employees/9 { email: "michelle@studio.com" }` (e-mail já do próprio) → 200 sem erro de duplicata
- `PUT /api/employees/9 {}` → 400 `validation_error` "informe ao menos um campo para atualizar"
- `PUT /api/employees/9 { email: "outro@salão.com" }` (de outro funcionário ativo) → 409 `duplicate_email`
- `PUT /api/employees/999 { name: "Ghost" }` → 404 `not_found`
- `PUT /api/employees/abc { name: "X" }` → 400 `validation_error` "id inválido"
- Recepcionista → 403; sem auth → 401
- Dialog abre pré-preenchido, fecha e lista atualiza após sucesso

### Tipos

- [x] T006 [P] [US1] Adicionar em `features/employees/types.ts` as interfaces: `UpdateEmployeePayload { name?: string; email?: string; phone?: string }` e `UpdatedEmployee { id: number; name: string; email: string | null; phone: string | null; updated_at: string }`

### Route Handler

- [x] T007 [US1] Criar `app/api/employees/[id]/route.ts` com: (1) `ParamsSchema = z.object({ id: z.coerce.number().int().min(1) })` — 400 `"id inválido"` se falhar; (2) `UpdateEmployeeSchema = z.object({ name: z.string().min(3,"nome deve ter ao menos 3 caracteres").max(255).transform(s => s.trim()).optional(), email: z.string().email("e-mail inválido").optional(), phone: z.string().regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido").optional() }).refine(d => d.name !== undefined || d.email !== undefined || d.phone !== undefined, { message: "informe ao menos um campo para atualizar" })`; (3) `export async function PUT(request, { params })`: auth via `createServerClient` → 401; profile via `createServiceRoleClient` → 401/403; validar body → 400; se `email` → SELECT em `employees` por `salon_id + email + deleted_at IS NULL + public_id != employeeId` → 409 `duplicate_email`; UPDATE com spread condicional `...(name !== undefined && { name })` etc. WHERE `public_id = employeeId AND salon_id = salon_id AND deleted_at IS NULL` RETURNING `public_id, name, email, phone, updated_at`; `data.length === 0` → 404 `not_found`; retornar 200 `{ id: public_id, name, email, phone, updated_at }`

### Hook React Query

- [x] T008 [P] [US1] Criar `features/employees/hooks/use-update-employee.ts` com `useUpdateEmployee()` usando `useMutation` do React Query v5: `mutationFn: async ({ id, payload }: { id: number; payload: UpdateEmployeePayload }) =>` chama `fetch(\`/api/employees/\${id}\`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })`; trata status 400 → `"validation_error"`, 401 → `"unauthorized"`, 403 → `"forbidden"`, 404 → `"not_found"`, 409 → `res.json().error` (`"duplicate_email"`), !ok → `"update_employee_error"`; `onSuccess` invalida `queryKey: ["employees"]`

### Dialog UI

- [x] T009 [US1] Criar `features/employees/components/edit-employee-dialog.tsx` espelhando `edit-customer-dialog.tsx`: (1) trigger: ícone `<Pencil className="size-4" />` com `variant="ghost" size="icon"` e tooltip "Editar" — `text-muted-foreground hover:text-foreground` (Slate `#667085`, Lumy Design System); (2) Dialog shadcn com título "Editar Funcionário"; (3) props: `employee: { id: number; name: string; email: string | null; phone: string | null }`; (4) react-hook-form + Zod resolver com `UpdateEmployeeSchema` (sem `.refine()` ao-menos-um no formulário); `defaultValues` pré-preenchidos com dados atuais; (5) campos: Nome (min 3), E-mail (opcional), Telefone (opcional) — sem campo `user_id` (imutável); (6) submit: chama `useUpdateEmployee` passando apenas campos alterados (`isDirty` ou spread com undefined para não-alterados); (7) `setError("root", { message: ... })` para `duplicate_email`; (8) `reset()` + `setOpen(false)` no `onSuccess`; (9) botão "Salvar": `bg-primary text-primary-foreground` (Plum-600); bordas `border-border` (Warm Border `#E7E1DC`); erros inline em `text-destructive`; fonte Inter via `font-sans`

### Index e Integração

- [x] T010 [US1] Adicionar em `features/employees/index.ts`: `export { EditEmployeeDialog } from "./components/edit-employee-dialog"` e `export { useUpdateEmployee } from "./hooks/use-update-employee"` e nos tipos: `UpdateEmployeePayload`, `UpdatedEmployee`
- [x] T011 [US1] Modificar `features/employees/components/employees-list.tsx` para importar `EditEmployeeDialog` e renderizar o botão de edição por linha na tabela — coluna de ações ao lado direito de cada row, passando os dados do funcionário (`id`, `name`, `email`, `phone`) como props ao dialog; seguindo o padrão de `customers-list.tsx`

---

## Phase 4: Polish & Cross-Cutting Concerns

- [x] T012 Verificar tipagem TypeScript: sem `any` implícito em `app/api/employees/[id]/route.ts`, `use-update-employee.ts` e `edit-employee-dialog.tsx`; confirmar que `params` é `Promise<{ id: string }>` (Next.js 16 App Router) e o `await params` está correto
- [ ] T013 Testar manualmente os 11 cenários do `quickstart.md`: atualizar só nome, só e-mail, e-mail próprio (idempotente), body vazio (400), nome inválido (400), e-mail duplicado (409), funcionário inexistente (404), de outro salão (404), :id inválido (400), recepcionista (403), dialog UI completo

---

## Dependencies

```
T001 ──┐
T002 ──┼──▶ T004 ──▶ T005 (migration aplicada)
T003 ──┘                 │
                         ▼
         T006 [P] ──▶ T007 ──▶ T012 ──▶ T013
         T008 [P] ──▶ T010
         T009    ──▶ T010
                    T011 ──▶ T013
```

## Parallel Execution — US1

```
[T001] Ler services/[id]   [T002] Ler edit-customer-dialog   [T003] Verificar diretório
              ↓                           ↓                             ↓
         [T004] Migration 027
                    ↓
              [T005] supabase db push
                    ↓
    [T006] types.ts [P]  [T007] handler PUT  [T008] hook [P]  [T009] dialog
                                 ↓                  ↓               ↓
                             [T010] index.ts (consolida tudo)
                                 ↓
                             [T011] employees-list.tsx (integração)
                                 ↓
                    [T012] type check  [T013] testes manuais
```

## Implementation Strategy

**Bloqueante**: T004–T005 (migration 027) devem ser concluídas antes de qualquer teste do PUT.  
**MVP**: T001–T011 entrega feature completa (API + Dialog + integração na lista).  
**Validação**: T012–T013 antes do PR.

**Estimativa total**: ~1h (conforme spec original).
