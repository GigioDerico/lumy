# Tasks: Registro de Novo Usuário

**Input**: Design documents from `specs/002-user-registration/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/register-action.md ✅

**Organization**: Tarefas agrupadas por user story para implementação e teste independentes.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências de tarefas incompletas)
- **[Story]**: User story correspondente (US1, US2)
- Caminhos completos incluídos em todas as descrições

---

## Phase 1: Setup (Estrutura Inicial)

**Purpose**: Preparar artefato de execução da feature

- [x] T001 Criar e organizar o plano de execução desta feature em `specs/002-user-registration/tasks.md`

---

## Phase 2: Foundational (Pré-requisitos Bloqueantes)

**Purpose**: Infraestrutura de dados e contratos compartilhados entre as user stories

**⚠️ CRÍTICO**: Nenhuma user story pode começar até esta fase estar completa

- [x] T002 Criar migration `supabase/migrations/003_create_salons.sql` com tabela `salons` (id, name, created_at, updated_at), índices e policies RLS de leitura/atualização para membros/admin
- [x] T003 Criar migration `supabase/migrations/004_register_salon_admin.sql` com função RPC `register_salon_admin(p_user_id, p_name, p_salon_name)` em `SECURITY DEFINER` para criar `salon` + `profile` atomicamente
- [x] T004 [P] Criar schema Zod de registro em `features/auth/schemas/register.schema.ts` com `name`, `email`, `password`, `confirm_password`, `salon_name`, regex de força de senha e validação de confirmação
- [x] T005 [P] Estender tipos em `features/auth/types.ts` com `RegisterError`, `RegisterResult` e mapa `registerErrorMessages`
- [x] T006 Atualizar interface pública em `features/auth/index.ts` para exportar `register`, `RegisterForm`, `RegisterError` e `RegisterResult`

**Checkpoint**: Foundation pronta — implementação das user stories pode começar

---

## Phase 3: User Story 1 — Registro bem-sucedido (Priority: P1) 🎯 MVP

**Goal**: Novo dono de salão cria conta válida, recebe tenant (`salon`) + `profile` admin e segue para o dashboard.

**Independent Test**: Submeter formulário válido em `/register` e verificar redirect para `/dashboard` + criação de `auth.users`, `salons` e `profiles` vinculados.

### Implementation for User Story 1

- [x] T007 [P] [US1] Criar página pública `app/(auth)/register/page.tsx` renderizando `RegisterForm` com conteúdo alinhado ao layout de autenticação Lumy
- [x] T008 [P] [US1] Criar `features/auth/components/register-form.tsx` com react-hook-form + zodResolver + componentes `Input`/`Button` do design system Lumy
- [x] T009 [US1] Implementar Server Action `register` em `features/auth/actions/register.ts` (validação Zod, normalização de e-mail, `supabase.auth.signUp`)
- [x] T010 [US1] Integrar RPC na action `register` (`register_salon_admin`) com `createServiceRoleClient`, retorno tipado e `redirect('/dashboard')` no sucesso
- [x] T011 [US1] Implementar rollback em `features/auth/actions/register.ts`: se RPC falhar após `signUp`, chamar `supabase.auth.admin.deleteUser(userId)` e retornar `SERVER_ERROR`
- [x] T012 [US1] Atualizar `supabase/seed.sql` para criar salão base quando necessário e manter seed funcional com `profiles` vinculados

**Checkpoint**: US1 funcional — registro cria conta + salão + perfil de forma consistente

---

## Phase 4: User Story 2 — Rejeição de dados inválidos (Priority: P1)

**Goal**: Registro inválido retorna feedback claro para campos, duplicidade de e-mail e erro interno.

**Independent Test**: Testar cenários inválidos (e-mail duplicado, senha fraca, confirmação diferente, campos vazios) e validar mensagens de erro adequadas sem criar conta.

### Implementation for User Story 2

- [x] T013 [US2] Mapear erros de domínio em `features/auth/actions/register.ts` (`VALIDATION_ERROR`, `EMAIL_ALREADY_EXISTS`, `INVALID_PASSWORD_STRENGTH`, `SERVER_ERROR`)
- [x] T014 [US2] Exibir erros inline e erro global em `features/auth/components/register-form.tsx` usando `registerErrorMessages`
- [x] T015 [US2] Adicionar CTA de navegação entre telas: link para `/register` em `features/auth/components/login-form.tsx` e link para `/login` em `features/auth/components/register-form.tsx`

**Checkpoint**: US1 + US2 funcionais — happy path e validações completas

---

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Validar build e fechar rastreabilidade das tasks

- [ ] T016 [P] Validar estático com `npm run lint` (bloqueado por erros preexistentes fora do escopo em `lumy-design-system/project/ui_kits` e `test/`)
- [x] T017 [P] Validar build com `npm run build`
- [ ] T018 Executar checklist manual do `specs/002-user-registration/quickstart.md` (bloqueado: Docker daemon indisponível para `supabase start`)
- [x] T019 Marcar conclusão das tarefas implementadas em `specs/002-user-registration/tasks.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende do Setup — BLOQUEIA user stories
- **US1 (Phase 3)**: Depende da conclusão do Foundational
- **US2 (Phase 4)**: Depende da base de US1 (reuso da action/form)
- **Polish (Phase 5)**: Depende da conclusão de US1 e US2

### Within Each User Story

- Schema/tipos antes da action (`T004/T005` antes de `T009`)
- Action antes da integração completa no form (`T009/T010` antes de `T014`)
- Migrations/RPC antes de validação manual no Supabase (`T002/T003` antes de `T018`)

### Parallel Opportunities

- `T002` e `T003` não são paralelos entre si (RPC depende de tabela)
- `T004` e `T005` podem rodar em paralelo
- `T007` e `T008` podem rodar em paralelo
- `T016` e `T017` podem rodar em paralelo

---

## Notes

- `[P]` = arquivos diferentes, sem dependências diretas
- Cada tarefa aponta para caminho real no repositório
- O foco deste pacote é concluir o fluxo de registro (`/register`) com consistência de dados multi-tenant
- Se `supabase start` não estiver disponível localmente, registrar bloqueio no `T018` sem mascarar status
