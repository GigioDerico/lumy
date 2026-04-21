# Tasks: Criar Cliente

**Input**: Design documents from `specs/008-create-customer/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

**Organization**: Tarefas agrupadas por user story para implementação e teste independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story a que a tarefa pertence (US1)

---

## Phase 1: Setup

**Purpose**: Sem nova migration necessária. Verificar dependências de shadcn/ui.

- [x] T001 Verificar que `features/customers/types.ts`, `app/api/customers/route.ts` e `features/customers/components/customers-list.tsx` existem (pré-requisitos da feature 007 que serão modificados nesta feature)

---

## Phase 2: Foundational (Tipos TypeScript)

**Purpose**: Adicionar novos tipos ao `types.ts` existente antes de implementar hook e componente

**⚠️ CRÍTICO**: Hook e componente dependem dos novos tipos

- [x] T002 Atualizar `features/customers/types.ts` — adicionar `CreatedCustomer` (`id`, `name`, `email | null`, `phone | null`, `preferences: CustomerPreferences | null`, `created_at`) e `CreateCustomerPayload` (`name: string`, `email?: string`, `phone?: string`, `preferences?: CustomerPreferences | null`)

**Checkpoint**: Tipos prontos — implementação da US1 pode começar

---

## Phase 3: User Story 1 — Cadastrar Novo Cliente (Priority: P1) 🎯 MVP

**Goal**: Endpoint POST /api/customers criado com validações Zod; formulário modal integrado na lista de clientes; cache invalidado após criação bem-sucedida

**Independent Test**: `curl -X POST http://localhost:3001/api/customers -H "Cookie: <session>" -H "Content-Type: application/json" -d '{"name":"Carol Souza","email":"carol@email.com"}' | jq .id` → retorna uuid; segundo POST com mesmo email → 409 `duplicate_email`

### Implementação US1

- [x] T003 [US1] Adicionar `export async function POST(request: Request)` em `app/api/customers/route.ts` — reutilizar `ALLOWED_ROLES` e pattern de auth/profile já existentes no mesmo arquivo; Zod `CreateCustomerSchema` com `name: z.string().min(3).max(255).transform(s => s.trim())`, `email: z.string().email().optional()`, `phone: z.string().regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/).optional()`, `preferences: z.object({...}).optional().nullable()`; parse body com `request.json().catch(() => null)` → 400 para body inválido; verificar email duplicado via `adminClient.from('customers').select('id').eq('salon_id', ...).eq('email', email).maybeSingle()` → 409; INSERT com `.insert({...}).select('id, name, email, phone, preferences, created_at').single()` → 201; try/catch → 500
- [x] T004 [P] [US1] Criar `features/customers/hooks/use-create-customer.ts` — `useCreateCustomer()` com `useMutation({ mutationFn: async (payload: CreateCustomerPayload) => fetch POST /api/customers ... })`, throws nomeados para 409 (`duplicate_email`), 400 (`validation_error`), outros (`create_error`); `onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customers'] })`
- [x] T005 [P] [US1] Criar `features/customers/components/new-customer-dialog.tsx` — Client Component; `Dialog` do shadcn/ui com trigger `Button` variante default (`UserPlus` ícone + "Novo cliente"); formulário com `useForm` + `zodResolver` usando schema Zod client-side (mesmo shape do server); campos: `Input` para `name` (obrigatório), `email` (opcional), `phone` (opcional), `Textarea` para `preferences.notes` (opcional); `onSubmit` chama `mutate(payload)`; ao `onSuccess`: fechar Dialog, resetar form; ao error `duplicate_email`: exibir mensagem inline "Este e-mail já está cadastrado"; botão submit mostra estado de loading (disabled + spinner); tokens Lumy: `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `Button`, `Input`, `Label` do shadcn/ui
- [x] T006 [US1] Atualizar `features/customers/components/customers-list.tsx` — importar `NewCustomerDialog`; adicionar `<NewCustomerDialog />` no header ao lado do campo de busca (`flex items-center gap-3` no container dos controles)

**Checkpoint**: US1 completa — botão "Novo cliente" na página /clientes abre modal, cria cliente, lista atualiza automaticamente

---

## Phase 4: Polish & Exports

**Purpose**: Exportações públicas e validação final

- [x] T007 Atualizar `features/customers/index.ts` — adicionar exportações: `NewCustomerDialog`, `useCreateCustomer`, `CreatedCustomer` (type), `CreateCustomerPayload` (type)
- [x] T008 [P] Verificar que POST sem auth retorna 401: `curl -s -X POST http://localhost:3001/api/customers -H "Content-Type: application/json" -d '{"name":"Test"}' | jq .error`
- [x] T009 [P] Executar `tsc --noEmit` no projeto para confirmar zero erros TypeScript

---

## Dependencies & Execution Order

### Dependências de Phase

- **Setup (Phase 1)**: Verificação de existência — sem criação de arquivos
- **Foundational (Phase 2)**: Depende do Phase 1 (T001 confirma que arquivos existem)
- **US1 (Phase 3)**: Depende do Phase 2 (T002 — novos tipos); T003 deve existir antes de T004 (que usa o endpoint); T004 e T005 [P] podem rodar em paralelo; T006 depende de T005
- **Polish (Phase 4)**: Depende de US1 completo

### Oportunidades de Paralelismo

- T004 e T005 em US1 podem rodar em paralelo (arquivos diferentes)
- T008 e T009 no Polish podem rodar em paralelo

---

## Parallel Example: User Story 1

```bash
# Após T003 (route.ts atualizado), lançar em paralelo:
Task: "T004 — Criar features/customers/hooks/use-create-customer.ts"
Task: "T005 — Criar features/customers/components/new-customer-dialog.tsx"

# Após T004 e T005:
Task: "T006 — Atualizar features/customers/components/customers-list.tsx"
```

---

## Implementation Strategy

### MVP (User Story 1 — única)

1. Phase 1: Verificação rápida (T001)
2. Phase 2: Atualizar tipos (T002)
3. Phase 3: POST handler (T003) → Hook + Dialog em paralelo (T004 + T005) → Integrar na lista (T006)
4. **PARAR E VALIDAR**: Testar criação de cliente via modal em http://localhost:3001/clientes
5. Phase 4: Polish (T007, T008 + T009 em paralelo)

---

## Notes

- [P] = arquivos diferentes, sem dependências entre si
- T003 adiciona `POST` no mesmo arquivo do `GET` — não criar arquivo novo
- Pattern de auth/profile já existe no GET handler do mesmo arquivo — reutilizar sem duplicar
- `request.json()` pode falhar se body não for JSON válido — usar `.catch(() => null)` + safeParse
- Fechar o Dialog após sucesso: usar estado `open` controlado (`useState(false)`) + `onOpenChange`
- `Label` do shadcn/ui pode não existir ainda — verificar `components/ui/label.tsx` antes de importar; se não existir, usar `<label>` nativo com `text-sm font-medium`
- Verificar `node_modules/next/dist/docs/` antes de escrever o Route Handler (AGENTS.md)
