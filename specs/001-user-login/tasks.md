# Tasks: Login de Usuário

**Input**: Design documents from `specs/001-user-login/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/login-action.md ✅

**Organization**: Tarefas agrupadas por user story para implementação e teste independentes.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências de tarefas incompletas)
- **[Story]**: User story correspondente (US1, US2, US3)
- Caminhos completos incluídos em todas as descrições

---

## Phase 1: Setup (Estrutura Inicial)

**Purpose**: Criar estrutura de diretórios e utilitários base do Supabase

- [x] T001 Criar estrutura de diretórios da feature: `features/auth/actions/`, `features/auth/components/`, `features/auth/schemas/`, `app/(auth)/login/`, `app/(dashboard)/`, `supabase/migrations/`
- [x] T002 [P] Criar utilitário Supabase server-side em `lib/supabase/server.ts` (createServerClient com cookies do Next.js)
- [x] T003 [P] Criar utilitário Supabase browser-side em `lib/supabase/browser.ts` (createBrowserClient singleton)

---

## Phase 2: Foundational (Pré-requisitos Bloqueantes)

**Purpose**: Infraestrutura de dados e configuração que DEVE estar completa antes de qualquer user story

**⚠️ CRÍTICO**: Nenhuma user story pode começar até esta fase estar completa

- [x] T004 Criar migration `supabase/migrations/001_create_profiles.sql` com tabela `profiles` (user_id, salon_id, name, role, is_active, timestamps), índices e RLS policies (read/update own, insert via service_role)
- [x] T005 Criar migration `supabase/migrations/002_create_auth_logs.sql` com tabela `auth_logs` (id, user_id nullable, email, event_type, ip_address, error_code nullable, created_at UTC) sem RLS de escrita (append-only via service_role)
- [x] T006 [P] Criar Zod schema de login em `features/auth/schemas/login.schema.ts` com validação de email (formato válido, máx. 255) e password (mín. 6, máx. 255) e export de `LoginInput` type
- [x] T007 [P] Definir tipos TypeScript em `features/auth/types.ts`: `LoginResult`, `LoginError` (INVALID_CREDENTIALS | UNAUTHORIZED | USER_NOT_FOUND | USER_INACTIVE | SERVER_ERROR), `UserProfile`
- [x] T008 Criar `proxy.ts` (substituto de `middleware.ts` no Next.js 16) na raiz do projeto para refresh automático de sessão Supabase em todas as rotas usando `@supabase/ssr`
- [x] T009 Criar `supabase/seed.sql` com 3 usuários de teste: admin@test-salon.com (role: admin, ativo), pro@test-salon.com (role: professional, ativo) e inactive@test-salon.com (role: admin, is_active: false)

**Checkpoint**: Foundation pronta — implementação das user stories pode começar

---

## Phase 3: User Story 1 — Autenticação bem-sucedida (Priority: P1) 🎯 MVP

**Goal**: Usuário ativo submete credenciais corretas e é redirecionado para a rota correspondente ao seu papel.

**Independent Test**: Executar `supabase start` + `npm run dev`, acessar `/login`, submeter admin@test-salon.com/senha123 e verificar redirecionamento para `/dashboard`.

### Implementation for User Story 1

- [x] T010 [P] [US1] Criar componente de página em `app/(auth)/login/page.tsx` (Server Component que renderiza o LoginForm e define metadata da página)
- [x] T011 [P] [US1] Criar estrutura base do `LoginForm` Client Component em `features/auth/components/login-form.tsx` com campos de email/password usando shadcn/ui Input e Button, sem lógica de submit ainda
- [x] T012 [US1] Implementar `signIn` Server Action (happy path) em `features/auth/actions/sign-in.ts`: validação Zod, chamada `supabase.auth.signInWithPassword`, retorno tipado com `LoginResult`
- [x] T013 [US1] Adicionar lógica de redirect por papel em `features/auth/actions/sign-in.ts`: admin → `/dashboard`, profissional → `/agenda`, recepcionista → `/recepcao` usando `redirect()` do Next.js
- [x] T014 [US1] Criar layout protegido em `app/(dashboard)/layout.tsx` que verifica sessão via Supabase server client e redireciona para `/login` se não autenticado
- [x] T015 [US1] Registrar evento de login bem-sucedido na tabela `auth_logs` em `features/auth/actions/sign-in.ts` com event_type `LOGIN_SUCCESS`, user_id e IP extraído dos headers

**Checkpoint**: US1 funcional — login bem-sucedido com redirect por papel testável independentemente

---

## Phase 4: User Story 2 — Rejeição de credenciais inválidas (Priority: P1)

**Goal**: Usuário com credenciais erradas recebe feedback claro sem acesso concedido e sem revelar qual campo está errado.

**Independent Test**: Submeter email válido + senha errada em `/login` e verificar mensagem "E-mail ou senha incorretos" sem redirect; submeter email inexistente e verificar mesma mensagem.

### Implementation for User Story 2

- [x] T016 [US2] Adicionar paths de erro UNAUTHORIZED e INVALID_CREDENTIALS à Server Action em `features/auth/actions/sign-in.ts` (erro Supabase → return `{ success: false, error: 'UNAUTHORIZED' }`)
- [x] T017 [US2] Conectar LoginForm à Server Action e exibir erros em `features/auth/components/login-form.tsx`: usar `form.setError('root', ...)` com mapa de mensagens (`errorMessages` de `features/auth/types.ts`)
- [x] T018 [US2] Adicionar validação client-side via `zodResolver(LoginSchema)` no `useForm` em `features/auth/components/login-form.tsx` para feedback imediato de campos ausentes/inválidos
- [x] T019 [US2] Registrar tentativas com falha (UNAUTHORIZED, INVALID_CREDENTIALS) na tabela `auth_logs` em `features/auth/actions/sign-in.ts` com event_type `LOGIN_FAILURE`, email e error_code

**Checkpoint**: US1 + US2 funcionais — happy path e error paths testáveis

---

## Phase 5: User Story 3 — Bloqueio de conta inativa (Priority: P2)

**Goal**: Usuário com conta inativa não acessa o sistema mesmo com credenciais corretas.

**Independent Test**: Submeter inactive@test-salon.com/senha123 em `/login` e verificar mensagem "Sua conta está inativa. Contate o administrador." sem redirect.

### Implementation for User Story 3

- [x] T020 [US3] Adicionar busca de profile à Server Action em `features/auth/actions/sign-in.ts`: após `signInWithPassword` bem-sucedido, fazer `SELECT` em `profiles WHERE user_id = auth.uid()` via Supabase server client
- [x] T021 [US3] Adicionar verificação `is_active` em `features/auth/actions/sign-in.ts`: se `profile.is_active === false` → chamar `supabase.auth.signOut()` + return `{ success: false, error: 'USER_INACTIVE' }`; se profile não encontrado → signOut + return `USER_NOT_FOUND`
- [x] T022 [US3] Adicionar exibição da mensagem USER_INACTIVE em `features/auth/components/login-form.tsx` (mensagem distinta de UNAUTHORIZED: "Sua conta está inativa. Contate o administrador.")
- [x] T023 [US3] Registrar tentativas USER_INACTIVE e USER_NOT_FOUND na tabela `auth_logs` em `features/auth/actions/sign-in.ts` com event_type `LOGIN_BLOCKED`

**Checkpoint**: Todas as user stories funcionais e independentemente testáveis

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Finalizar exports, layout de rota e validação end-to-end

- [x] T024 [P] Criar `features/auth/index.ts` exportando a interface pública: `signIn` action, `LoginForm` component, tipos `LoginResult` e `LoginError`
- [x] T025 [P] Criar `app/(auth)/layout.tsx` com layout para rotas não autenticadas (logo, container centralizado, sem navbar do dashboard)
- [ ] T026 Executar todos os cenários do `specs/001-user-login/quickstart.md` localmente e confirmar que SC-001 a SC-006 são satisfeitos (bloqueado: Docker daemon indisponível para `supabase start`)
- [x] T027 [P] Atualizar `specs/001-user-login/contracts/login-action.md` com o caminho final da Server Action implementada

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — iniciar imediatamente
- **Foundational (Phase 2)**: Depende da conclusão do Setup — BLOQUEIA todas as user stories
- **US1 (Phase 3)**: Depende da conclusão do Foundational — sem dependências de outras stories
- **US2 (Phase 4)**: Depende da conclusão do US1 (reutiliza sign-in.ts e login-form.tsx)
- **US3 (Phase 5)**: Depende da conclusão do US2 (adiciona camadas ao sign-in.ts)
- **Polish (Phase 6)**: Depende da conclusão de todas as user stories

### Within Each User Story

- Server Action implementada antes do Form ser conectado (T012 antes de T017)
- Form estruturado antes de conectar (T011 antes de T017)
- Logs adicionados após a lógica principal da action (T015, T019, T023 por último na story)

### Parallel Opportunities

- T002 + T003 (Fase 1): utilitários Supabase — paralelos
- T006 + T007 (Fase 2): schema Zod + tipos TS — paralelos
- T010 + T011 (Fase 3): page + form skeleton — paralelos (arquivos diferentes)
- T024 + T025 + T027 (Fase 6): todos paralelos

---

## Parallel Example: Phase 3 (US1)

```bash
# Rodar em paralelo (arquivos diferentes):
Task T010: "Criar app/(auth)/login/page.tsx"
Task T011: "Criar features/auth/components/login-form.tsx (skeleton)"

# Sequencial após T010 + T011:
Task T012: "Implementar signIn Server Action (happy path)"
Task T013: "Adicionar redirect por papel"
Task T014: "Criar layout protegido"
Task T015: "Registrar log de sucesso"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1: Setup
2. Completar Phase 2: Foundational (CRÍTICO — bloqueia todas as stories)
3. Completar Phase 3: US1 (login bem-sucedido + redirect)
4. **PARAR e VALIDAR**: Testar US1 independentemente via `quickstart.md`
5. Deploy/demo se pronto

### Incremental Delivery

1. Setup + Foundational → infraestrutura pronta
2. US1 → Login funcional com redirect por papel (MVP!)
3. US2 → Tratamento de erros de credenciais
4. US3 → Bloqueio de conta inativa
5. Polish → Finalização e validação completa

---

## Notes

- `[P]` = arquivos diferentes, sem dependências entre si
- `[USn]` = rastreia a user story para cada tarefa
- A Server Action `sign-in.ts` é construída incrementalmente por fase — cada fase adiciona uma camada sem quebrar a anterior
- Commit após cada fase ou grupo lógico
- Parar em cada Checkpoint para validar a story independentemente
- Evitar: modificar o mesmo arquivo em paralelo, dependências cross-story que quebrem independência
