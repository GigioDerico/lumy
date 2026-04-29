# Tasks: Registrar Pagamento (038)

**Input**: Design documents from `specs/038-register-payment/`
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

**Contexto**: Feature crítica de mutação financeira. Exige endpoint novo (`POST /api/payments`), migrações para IDs públicos numéricos em comanda/pagamento e função SQL transacional para registrar pagamento e fechar comanda automaticamente quando atingir/exceder o total.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências diretas)
- **[Story]**: User story correspondente (US1, US2, US3)

---

## Phase 1: Setup (Leitura de Contexto)

**Purpose**: Confirmar padrões existentes antes de implementar.

- [X] T001 Ler `app/api/commands/[id]/close/route.ts` para reaproveitar padrão de auth, role check e mapeamento de status HTTP
- [X] T002 Ler `supabase/migrations/033_create_commissions_and_payments.sql` e `034_create_close_cashier_ticket_fn.sql` para alinhar lógica financeira já existente
- [X] T003 Ler `features/commands/types.ts` e `features/commands/index.ts` para planejar inclusão dos novos tipos/hook sem quebrar exports

---

## Phase 2: Foundational — Migrações (Bloqueante)

**Purpose**: Criar base de dados necessária para contrato numérico e fluxo transacional.

**⚠️ CRÍTICO**: Nenhuma tarefa da API/hook deve começar antes desta phase.

- [X] T004 Criar `supabase/migrations/035_add_public_id_to_cashier_and_payments.sql` adicionando `public_id integer GENERATED ALWAYS AS IDENTITY` em `cashier_tickets` e `payment_records`, com índices únicos (`cashier_tickets_public_id_idx`, `payment_records_public_id_idx`) e backfill seguro quando aplicável
- [X] T005 Criar `supabase/migrations/036_create_register_payment_fn.sql` com função `public.register_cashier_payment(p_ticket_public_id integer, p_salon_id uuid, p_user_id uuid, p_payment_method text, p_amount integer) RETURNS jsonb` em `SECURITY DEFINER` com fluxo: lock da comanda por `FOR UPDATE`, validações (`not_found`, `already_paid`, `invalid_amount`), insert em `payment_records`, soma acumulada, fechamento automático (update `cashier_tickets`, comissões, auditoria) quando `total_paid_after >= total_amount`, retorno JSON do pagamento criado
- [X] T006 Aplicar migrations pendentes (`supabase db push` ou equivalente do projeto) e validar no banco: colunas `public_id` existem e função `register_cashier_payment` está disponível no schema `public`

**Checkpoint**: schema pronto para contrato numérico e registro de pagamento atômico.

---

## Phase 3: User Story 1 — Registrar pagamento em comanda aberta (Priority: P1) 🎯 MVP

**Goal**: Entregar `POST /api/payments` com validação, autorização e criação de pagamento.

**Independent Test**: Quickstart cenários 1 e 2 (201 com payload correto, `reference` opcional sem persistência).

### Implementation for User Story 1

- [X] T007 [US1] Adicionar em `features/commands/types.ts` os tipos da função #36: `RegisterPaymentPayload`, `RegisterPaymentResponse` e enum de método de pagamento (`Dinheiro | PIX | Cartão`) com `id` e `comanda_id` numéricos
- [X] T008 [US1] Criar `app/api/payments/route.ts` com handler `POST`: validar body via Zod (`comanda_id`, `payment_method`, `amount`, `reference?`), autenticar usuário (`401`), validar permissão (`admin`/`receptionist`, retornando `403`), converter `amount` reais→centavos, chamar RPC `register_cashier_payment`, mapear retorno para `201/404/409/422/500`
- [X] T009 [US1] No mesmo handler, resolver `recorded_by` no response como e-mail do usuário autenticado mantendo `recorded_by` UUID no banco
- [X] T010 [US1] Criar `features/commands/hooks/use-register-payment.ts` com `useMutation` para `POST /api/payments` e tratamento de erros de domínio
- [X] T011 [US1] Atualizar `features/commands/index.ts` exportando `useRegisterPayment` e os novos tipos

**Checkpoint**: pagamento válido é registrado e retorna contrato 201 conforme `contracts/api.md`.

---

## Phase 4: User Story 2 — Fechamento automático ao atingir total (Priority: P1)

**Goal**: Garantir que pagamento acumulado fecha comanda automaticamente com efeitos completos.

**Independent Test**: Quickstart cenários 3 e 4 (atinge/excede total => comanda fechada com auditoria/comissões).

### Implementation for User Story 2

- [X] T012 [US2] Implementar na função SQL (`036_create_register_payment_fn.sql`) a soma acumulada de pagamentos por comanda e branch de fechamento quando `SUM(payment_records.amount) >= cashier_tickets.total_amount`
- [X] T013 [US2] Reutilizar na função SQL a geração de `employee_commissions` com os mesmos critérios do fechamento completo (`cti.deleted_at IS NULL`, cálculo em centavos com `ROUND`)
- [X] T014 [US2] Inserir log imutável em `financial_audit_log` no fechamento automático com `action='cashier_ticket.close'`, `entity_type='cashier_ticket'`, `amount_before` e `amount_after`
- [X] T015 [US2] Atualizar `cashier_tickets` no fechamento automático (`is_paid=true`, `close_time=now()`, `payment_method` do pagamento atual) sem gerar estado parcial

**Checkpoint**: ao completar ou exceder o total, comanda é fechada na mesma transação.

---

## Phase 5: User Story 3 — Segurança e validações (Priority: P1)

**Goal**: Bloquear usos indevidos (auth/role/estado inválido) sem persistência indevida.

**Independent Test**: Quickstart cenários 5, 6 e 7.

### Implementation for User Story 3

- [X] T016 [US3] Garantir erro `409 already_paid` para comanda já paga sem criar novo `payment_record`
- [X] T017 [US3] Garantir isolamento por tenant: `comanda_id` de outro `salon_id` retorna `404 comanda_not_found`
- [X] T018 [US3] Garantir erros de validação (`400 validation_error` / `422 invalid_amount`) para payload inválido ou valor não positivo
- [X] T019 [US3] Garantir que `reference` não é persistido em nenhuma tabela desta feature

**Checkpoint**: controles de autenticação/autorização/validação aderentes à spec.

---

## Phase 6: Polish & Validação Final

**Purpose**: Verificação técnica e funcional de ponta a ponta.

- [X] T020 [P] Executar `npm run lint` e corrigir regressões introduzidas pela feature
- [X] T021 [P] Executar `npm run build` para validar tipagem/build do Next.js
- [ ] T022 Executar validação manual de `specs/038-register-payment/quickstart.md` (cenários 1–7) e registrar pendências encontradas

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: sem dependências
- **Phase 2 (Foundational)**: depende de Phase 1; bloqueia todas as demais
- **Phase 3 (US1)**: depende de Phase 2
- **Phase 4 (US2)**: depende de Phase 2 e integra com artefatos da US1
- **Phase 5 (US3)**: depende de Phase 3 e Phase 4
- **Phase 6 (Polish)**: depende de todas as stories concluídas

### Within Each Phase

- Phase 2: T004 → T005 → T006 (sequencial)
- Phase 3: T007 → T008 → T009 e T010 [P] → T011
- Phase 4: T012 → T013/T014 [P] → T015
- Phase 5: T016/T017/T018/T019 podem ser executadas em paralelo após endpoint e função SQL estáveis

### Parallel Opportunities

- T010 pode rodar em paralelo com T009 após T008
- T013 e T014 podem rodar em paralelo após T012
- T020 e T021 podem rodar em paralelo na fase final

---

## Implementation Strategy

### MVP First (US1)

1. Finalizar Phase 1 e Phase 2
2. Entregar Phase 3 completa
3. Validar cenários 1 e 2 do quickstart
4. Só então avançar para fechamento automático e hardening

### Incremental Delivery

1. Schema e função SQL (Phase 2)
2. API + hook de pagamento (Phase 3)
3. Fechamento automático completo (Phase 4)
4. Segurança/validações finais (Phase 5)
5. Lint/build + quickstart completo (Phase 6)

---

## Notes

- Requisito funcional menciona role `cashier`, mas o schema atual de `profiles.role` não contém esse valor; nesta feature o mapeamento técnico é `admin | receptionist`
- IDs públicos numéricos da API (`id`, `comanda_id`) são `public_id`; UUID continua interno
- `reference` é estritamente de entrada e não deve gerar alteração de schema
