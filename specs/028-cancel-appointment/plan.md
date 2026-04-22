# Implementation Plan: Cancelar Agendamento

**Branch**: `028-cancel-appointment` | **Date**: 2026-04-22 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/028-cancel-appointment/spec.md`

## Summary

Implementar `PATCH /api/appointments/:id/cancel` em `app/api/appointments/[id]/cancel/route.ts` para cancelar agendamentos com isolamento por `salon_id`, autenticação JWT e autorização por perfil. O endpoint deve aceitar `:id` como `public_id` inteiro, retornar `200` com `{ id, status: "Cancelado", updated_at }`, manter idempotência para agendamento já cancelado e bloquear acessos fora de escopo com `401/403/404`.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS v2, Zod, PostgreSQL (Supabase)  
**Storage**: Tabela `appointments` existente (usa `public_id`, `status`, `updated_at`)  
**Testing**: `npm run build` + validações manuais via quickstart  
**Target Platform**: Route Handler backend em Next.js (`/api/*`)  
**Project Type**: Web SaaS multi-tenant (API REST)  
**Performance Goals**: Cancelamento em < 1 segundo  
**Constraints**: `:id` integer público; resposta idempotente para status já `Cancelado`; escopo estrito por `salon_id`; sem `any` implícito  
**Scale/Scope**: 1 handler PATCH + tipos de resposta + contratos/documentação

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [X] **Arquitetura**: Implementação no App Router com TypeScript strict, Zod e Supabase server-side.
- [X] **Multi-Tenancy**: Leitura e escrita sempre filtradas por `salon_id` e `deleted_at IS NULL`.
- [X] **Qualidade**: Contratos explícitos de erro, datas em UTC e sem tipagem fraca.
- [X] **Segurança**: Chaves sensíveis apenas no servidor (`createServiceRoleClient`), sem exposição ao client.
- [X] **Segmentação**: Endpoint em `app/api/appointments/[id]/cancel/route.ts`; tipos no módulo `features/appointments`.

## Project Structure

### Documentation (this feature)

```text
specs/028-cancel-appointment/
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
app/api/appointments/[id]/cancel/route.ts      # CRIAR

features/appointments/
├── types.ts                                   # MODIFICAR: CancelAppointmentResponse
└── index.ts                                   # MODIFICAR: exportar novo tipo
```

**Structure Decision**: Implementação backend-only com endpoint dedicado para ação de cancelamento, reutilizando padrões de autenticação/autorização já existentes no módulo de agendamentos.

## Phase 0: Research Output

Ver [research.md](research.md).

Decisões principais:
1. Endpoint dedicado em `app/api/appointments/[id]/cancel/route.ts`.
2. `:id` tratado como `public_id` integer (padrão já consolidado).
3. Cancelamento idempotente para agendamento já `Cancelado` com retorno `200`.
4. Perfis permitidos: `admin`, `receptionist` e `professional` (somente próprios agendamentos).
5. Sem migration adicional nesta feature.

## Phase 1: Design & Contracts

### 1) Route Handler PATCH

Arquivo: `app/api/appointments/[id]/cancel/route.ts`

Fluxo:
1. Validar `params.id` com `z.coerce.number().int().min(1)`.
2. Autenticar sessão (`createServerClient`) -> `401 unauthorized`.
3. Carregar perfil ativo (`createServiceRoleClient`) -> `401` sem perfil ativo, `403` para role não permitida.
4. Buscar agendamento por `public_id + salon_id + deleted_at IS NULL`.
5. Para `professional`, validar vínculo com `employees.id` do usuário e bloquear cancelamento de agendamento de outro funcionário (`403`).
6. Atualizar status para `Cancelado` (inclusive quando já estiver cancelado) e retornar `200` com `id,status,updated_at`.
7. Falhas inesperadas -> `500 internal_error`.

### 2) Tipos

Atualizar `features/appointments/types.ts`:

```ts
export interface CancelAppointmentResponse {
  id: number;
  status: "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";
  updated_at: string;
}
```

Atualizar `features/appointments/index.ts` exportando `CancelAppointmentResponse`.

### 3) Artifacts gerados nesta fase

- [research.md](research.md)
- [data-model.md](data-model.md)
- [quickstart.md](quickstart.md)
- [contracts/api.md](contracts/api.md)

## Post-Design Constitution Check

- [X] Arquitetura aderente ao App Router + Zod + Supabase.
- [X] Multi-tenancy preservada (`salon_id` em todas as consultas).
- [X] Segurança de autorização por perfil aplicada no servidor.
- [X] Contrato de resposta/erros fechado e testável.
- [X] Sem mudanças de UI fora do escopo da função.

## Complexity Tracking

Sem violações da constitution para esta feature.
