# Tasks: Gestão de Roles de Usuários

**Input**: Design documents from `specs/043-user-roles-management/`  
**Prerequisites**: plan.md ✅ · spec.md ✅ · research.md ✅ · data-model.md ✅ · contracts/ ✅

**Tests**: Não solicitados explicitamente — omitidos nesta geração.

**Organization**: Tarefas agrupadas por user story para entrega incremental e testável independentemente.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Pode rodar em paralelo (arquivos distintos, sem dependências incompletas)
- **[Story]**: User story da spec.md (US1–US4)

---

## Phase 1: Setup (Estrutura da Feature)

**Purpose**: Criar esqueleto de diretórios e stubs para a feature `users`.

- [x] T001 Criar estrutura de diretórios: `features/users/schemas/`, `features/users/actions/`, `features/users/hooks/`, `features/users/components/`
- [x] T002 [P] Criar stub `app/(dashboard)/usuarios/page.tsx` retornando fragmento vazio (será preenchido na Phase 3)
- [x] T003 [P] Criar stub `app/api/users/route.ts` retornando `405 Method Not Allowed` (será implementado na Phase 3)

---

## Phase 2: Foundational (DB + Camada de Controle de Acesso)

**Purpose**: Infraestrutura bloqueante — DEVE estar completa antes de qualquer user story.

**⚠️ CRÍTICO**: Nenhuma user story pode ser iniciada até esta fase estar completa.

- [x] T004 Criar migration `supabase/migrations/042_profiles_rls_admin_policies.sql` com as policies `profiles: admin read salon` e `profiles: admin update salon` conforme `data-model.md`
- [x] T005 Atualizar `lib/supabase/get-viewer-role.ts` para também verificar `is_active = true` no perfil — retornar `null` se inativo (bloqueia login de usuários desativados)
- [x] T006 Atualizar `lib/supabase/middleware.ts` para redirecionar para `/login` quando `getViewerRole()` retornar `null` em rotas do dashboard (cobre o caso de usuário banido/inativo)
- [x] T007 [P] Adicionar link "Usuários" no sidebar em `components/lumy/dashboard-shell.tsx` — visível apenas quando `viewerRole === 'admin'`, apontando para `/usuarios`

**Checkpoint**: Migration aplicada localmente. Sidebar mostra link "Usuários" para admin. Usuário inativo é redirecionado ao tentar acessar o dashboard.

---

## Phase 3: US2 — Criar Usuário com Role Específica (Priority: P1) 🎯 MVP

**Goal**: Admin pode convidar novo usuário (qualquer role, incluindo admin) com envio automático de email.

**Independent Test**: Logado como admin, abrir `/usuarios`, clicar em "Convidar usuário", preencher nome/email/role, submeter — verificar que um novo perfil aparece na lista com badge "Convite pendente" e que o email de convite foi enviado.

- [x] T008 [P] [US2] Criar `features/users/types.ts` com tipos `UserProfile`, `CreateUserInput`, `UpdateUserInput` conforme `data-model.md`
- [x] T009 [P] [US2] Criar `features/users/schemas/create-user.schema.ts` com `CreateUserSchema` (name min 3, email válido, role enum) usando Zod
- [x] T010 [US2] Implementar `GET /api/users/route.ts`: buscar todos os perfis do salon via service_role (join `profiles` + `auth.users` para obter `email` e `last_sign_in_at`), retornar array `UserProfile[]` com `invite_pending` derivado de `last_sign_in_at IS NULL` — restrito a `admin`
- [x] T011 [US2] Implementar Server Action `features/users/actions/create-user.ts`: validar input com `CreateUserSchema`, verificar email duplicado no salon, chamar `supabase.auth.admin.inviteUserByEmail(email, { data: { name, role, salon_id } })`, inserir registro em `profiles` com `user_id` retornado — propagar erros tipados conforme `contracts/users-api.md`
- [x] T012 [US2] Criar `features/users/hooks/use-users.ts` com hook `useUsers()` usando React Query v5 (GET `/api/users`, invalidate key `['users']`)
- [x] T013 [US2] Criar `features/users/components/create-user-dialog.tsx`: Dialog com form react-hook-form + zod (campos: nome, email, role select), chamar `createUser` action, invalidar query `['users']` no sucesso — responsivo `max-w-full sm:max-w-md`
- [x] T014 [US2] Criar `features/users/components/users-management.tsx`: container com header "Usuários do Studio" + botão "Convidar usuário" (admin-only) + slot para `<UsersList />`
- [x] T015 [US2] Atualizar `app/(dashboard)/usuarios/page.tsx`: chamar `getViewerRole()`, redirecionar para `/dashboard` se role !== 'admin', renderizar `<UsersManagement viewerRole={viewerRole} />`

**Checkpoint**: Admin consegue convidar novo usuário. Perfil criado aparece na lista (a ser construída na US3). Não-admin vê tela de acesso negado.

---

## Phase 4: US3 — Gerenciar Usuários Existentes (Priority: P2)

**Goal**: Admin pode ver lista de usuários, alterar role e ativar/desativar contas.

**Independent Test**: Logado como admin, na lista de usuários, alterar role de um usuário de `professional` para `receptionist` — verificar mensagem de sucesso. Desativar um usuário — verificar que o usuário não consegue fazer login. Reativar — login funciona novamente.

- [x] T016 [P] [US3] Implementar Server Action `features/users/actions/update-user.ts`: validar input com `UpdateUserSchema`, buscar target user por `public_id` no salon, verificar proteção de último admin (COUNT admins ativos), aplicar update em `profiles` — se `is_active = false`: chamar `supabase.auth.admin.updateUserById(userId, { ban_duration: '876600h' })`; se `is_active = true`: `ban_duration: 'none'` — propagar erros tipados
- [x] T017 [P] [US3] Implementar Server Action `features/users/actions/resend-invite.ts`: buscar user por `public_id`, verificar `invite_pending = true`, chamar `supabase.auth.admin.inviteUserByEmail(email)` novamente
- [x] T018 [US3] Criar `features/users/components/users-list.tsx`: lista responsiva — cards no mobile (`md:hidden`), tabela no desktop (`hidden md:table`) com colunas nome, email, role badge, status badge, "convite pendente" indicator, ações (editar, reenviar convite) — padrão `px-4 py-3 md:px-6 md:py-4`, `min-w-0 flex-1 truncate`, `max-w-full sm:max-w-2xl` nos dialogs
- [x] T019 [US3] Criar `features/users/components/edit-user-dialog.tsx`: Dialog com select de role e toggle ativo/inativo, mostrar aviso "Desativar encerrará a sessão ativa do usuário", proteção visual quando for o último admin — chamar `updateUser` action
- [x] T020 [US3] Integrar `<UsersList />` e `<EditUserDialog />` no `features/users/components/users-management.tsx`, passar `canEdit={viewerRole === 'admin'}` e conectar estado de dialog de edição

**Checkpoint**: Admin consegue ver lista completa, editar roles, desativar/reativar. Último admin não pode ser rebaixado — UI mostra erro explicativo.

---

## Phase 5: US1 — Verificação do Registro como Admin (Priority: P1)

**Goal**: Confirmar que novos registros sempre recebem role `admin` — a lógica já existe via `register_salon_admin` RPC.

**Independent Test**: Criar nova conta do zero — verificar na tabela `profiles` que `role = 'admin'` e `is_active = true`.

- [x] T021 [US1] Revisar `features/auth/actions/register.ts` para confirmar que chama `register_salon_admin` RPC (que já insere `role = 'admin'`) — se não existir, implementar chamada à RPC após `supabase.auth.signUp()`; nenhuma alteração de UI necessária

**Checkpoint**: Novo registro sempre cria perfil com `role = 'admin'`. Nenhuma seleção de role exposta no formulário de cadastro.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Qualidade, responsividade e entrega pública da feature.

- [x] T022 [P] Criar `features/users/index.ts` exportando `UsersManagement` e tipos públicos
- [x] T023 Validar responsividade do `/usuarios` em 320px, 768px e 1024px+ conforme `lumy-design-system/project/RESPONSIVIDADE.md` — checar: cards mobile, touch targets ≥44px, sem overflow horizontal, dialogs `max-w-full sm:max-w-md`
- [x] T024 [P] Adicionar estados de loading (skeletons), erro (retry button) e lista vazia no `users-list.tsx` — padrão consistente com `appointments-list.tsx`
- [x] T025 Testar fluxo completo end-to-end: registro → login como admin → convidar usuário → aceitar convite → login como novo usuário → verificar permissões → admin desativa usuário → verificar que sessão é encerrada

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende de Phase 1 — **bloqueia todas as user stories**
- **US2 (Phase 3)**: Depende de Phase 2
- **US3 (Phase 4)**: Depende de Phase 3 (usa `useUsers` hook e estrutura de lista)
- **US1 (Phase 5)**: Independente — pode rodar em paralelo com Phase 3 ou 4
- **Polish (Phase 6)**: Depende de US2 e US3 completos

### User Story Dependencies

- **US2 (P1)**: Inicia após Phase 2 — nenhuma dependência de outra story
- **US3 (P2)**: Inicia após US2 (reutiliza hook e management component)
- **US1 (P1)**: Verificação independente — pode ser feita a qualquer momento após Phase 2
- **US4 (P1)**: Implementada na Phase 2 (middleware + sidebar) — cross-cutting

### Within Each Phase

- Tarefas marcadas `[P]` podem ser executadas em paralelo (arquivos distintos)
- T010 depende de T008 (tipos)
- T011 depende de T009 (schema)
- T013 depende de T011 (action) e T012 (hook)
- T014 depende de T013
- T015 depende de T014
- T016/T017 são paralelas entre si
- T018 depende de T008 (tipos)
- T019 depende de T016
- T020 depende de T018, T019

---

## Parallel Example: Phase 3 (US2)

```
# Iniciar em paralelo após Phase 2:
T008: features/users/types.ts
T009: features/users/schemas/create-user.schema.ts

# Após T008 concluído:
T010: app/api/users/route.ts
T011: features/users/actions/create-user.ts
T012: features/users/hooks/use-users.ts

# Após T011 + T012:
T013: features/users/components/create-user-dialog.tsx

# Após T013:
T014: features/users/components/users-management.tsx
T015: app/(dashboard)/usuarios/page.tsx
```

---

## Implementation Strategy

### MVP First (US2 — Convidar Usuário)

1. Completar Phase 1: Setup
2. Completar Phase 2: Foundational (DB + middleware + sidebar)
3. Completar Phase 3: US2 (convidar usuário)
4. **PARAR e VALIDAR**: Admin consegue convidar e o perfil aparece
5. Seguir para US3 (gerenciamento completo)

### Incremental Delivery

1. Phase 1 + 2 → Acesso controlado por role no dashboard (US4 entregue)
2. Phase 3 → Admin consegue convidar usuários (US2 entregue)
3. Phase 4 → Admin consegue gerenciar usuários existentes (US3 entregue)
4. Phase 5 → Validação do registro como admin (US1 confirmada)
5. Phase 6 → Polish e validação final

---

## Notes

- `[P]` = arquivos distintos, sem dependências incompletas
- Commits sugeridos: após cada phase completa
- Verificar que migration 042 foi aplicada (`supabase db push` ou via dashboard) antes de testar
- `supabase.auth.admin.*` requer `SUPABASE_SERVICE_ROLE_KEY` — confirmar que está em `.env.local` e NUNCA em Client Components
- Expiry de convite (24h) é configurável no painel Supabase: Settings → Auth → Email → "OTP expiry" → 86400
