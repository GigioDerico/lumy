# Implementation Plan: Confirmar Agendamento

**Branch**: `024-confirm-appointment` | **Date**: 2026-04-22 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/024-confirm-appointment/spec.md`

## Summary

Implementar `PATCH /api/appointments/:id/confirm` em `app/api/appointments/[id]/confirm/route.ts` para confirmar agendamentos com regras de estado e permissão por perfil. Como a spec define `:id` como `public_id` inteiro, o plano inclui migration bloqueante para adicionar `public_id` em `appointments` e index único. A confirmação deve respeitar multi-tenancy por `salon_id`, permitir `admin/receptionist` no salão inteiro, permitir `employee` apenas em agendamentos próprios, rejeitar `Confirmado/Finalizado` com `422 invalid_status_transition` e retornar `200` com `id,status,updated_at`.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS v2, Zod, PostgreSQL (Supabase)  
**Storage**: Tabela `appointments` + migration 031  
**Testing**: `npm run build` + validações manuais via quickstart  
**Target Platform**: Route Handler backend em Next.js (`/api/*`)  
**Project Type**: Web SaaS multi-tenant (API REST)  
**Performance Goals**: Confirmação em < 1 segundo  
**Constraints**: `:id` público integer; status inválido retorna `422 invalid_status_transition`; escopo estrito por `salon_id`; sem `any` implícito  
**Scale/Scope**: 1 migration, 1 handler PATCH, tipos de resposta e ajuste de contratos

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [X] **Arquitetura**: Route Handler App Router + TypeScript strict + Zod + Supabase server-side.
- [X] **Multi-Tenancy**: Todas as operações de leitura/escrita filtradas por `salon_id` e `deleted_at IS NULL`.
- [X] **Qualidade**: Erros contratuais explícitos, sem `any` implícito, datas UTC.
- [X] **Segurança**: `service_role` apenas em contexto servidor; sem exposição de chaves no client.
- [X] **Segmentação**: API em `app/api/appointments/[id]/confirm/route.ts`; tipos no módulo `features/appointments`.

## Project Structure

### Documentation (this feature)

```text
specs/024-confirm-appointment/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── api.md
└── tasks.md               # gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
└── 031_appointments_add_public_id.sql          # CRIAR (bloqueante)

app/api/appointments/[id]/confirm/route.ts      # CRIAR

features/appointments/
├── types.ts                                    # MODIFICAR: ConfirmAppointmentResponse
└── index.ts                                    # MODIFICAR: exportar novo tipo
```

**Structure Decision**: Implementação backend-first, com endpoint PATCH dedicado e validações no servidor; sem mudanças de UI nesta função.

## Phase 0: Research Output

Ver [research.md](research.md).

Decisões principais:
1. O endpoint de confirmação ficará em `app/api/appointments/[id]/confirm/route.ts`.
2. `:id` será tratado como `public_id` inteiro, exigindo migration de `public_id` em `appointments`.
3. Para robustez em concorrência, a confirmação será feita com atualização condicionada por estado + verificação de estado atual para diferenciar `404` de `422`.
4. Perfis permitidos: `admin`, `receptionist` (salão inteiro) e `professional` apenas em agendamentos próprios.

## Phase 1: Design & Contracts

### 1) Migration

#### Migration 031 — adicionar `public_id` em `appointments`

Arquivo: `supabase/migrations/031_appointments_add_public_id.sql`

```sql
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS public_id integer GENERATED ALWAYS AS IDENTITY;

CREATE UNIQUE INDEX IF NOT EXISTS appointments_public_id_idx
  ON public.appointments (public_id);
```

### 2) Route Handler PATCH

Arquivo: `app/api/appointments/[id]/confirm/route.ts`

Fluxo:
1. Validar `params.id` com `z.coerce.number().int().min(1)`.
2. Autenticar sessão (`createServerClient`) -> `401 unauthorized`.
3. Carregar perfil (`createServiceRoleClient`) -> `401` sem perfil ativo, `403` para role não permitida.
4. Resolver escopo:
   - `admin`/`receptionist`: salão inteiro.
   - `professional`: buscar `employees.id` próprio e restringir update aos agendamentos onde `appointments.employee_id = ownEmployeeId`.
5. Buscar agendamento alvo por `public_id + salon_id + deleted_at IS NULL`.
   - `404 not_found` se ausente.
   - `403 forbidden` para profissional fora do próprio agendamento.
6. Regras de estado:
   - Se status atual em `Confirmado` ou `Finalizado` -> `422 { error: "invalid_status_transition" }`.
7. Atualizar para `Confirmado` e retornar `id,status,updated_at` com `200`.
8. Falhas inesperadas -> `500 internal_error`.

### 3) Tipos

Atualizar `features/appointments/types.ts`:

```ts
export interface ConfirmAppointmentResponse {
  id: number;
  status: "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";
  updated_at: string;
}
```

Atualizar `features/appointments/index.ts` exportando `ConfirmAppointmentResponse`.

### 4) Artifacts gerados nesta fase

- [research.md](research.md)
- [data-model.md](data-model.md)
- [quickstart.md](quickstart.md)
- [contracts/api.md](contracts/api.md)

## Post-Design Constitution Check

- [X] Arquitetura aderente ao App Router + Zod + Supabase.
- [X] Multi-tenancy preservada (`salon_id` em todas as consultas).
- [X] Segurança de autorização por perfil aplicada no servidor.
- [X] Contrato de erros fechado e testável.
- [X] Sem mudanças de UI fora do escopo da função.

## Complexity Tracking

Sem violações da constitution para esta feature.
