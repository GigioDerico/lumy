# Implementation Plan: Buscar Funcionário por ID

**Branch**: `021-get-employee-by-id` | **Date**: 2026-04-22 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/021-get-employee-by-id/spec.md`

## Summary

Implementar `GET /api/employees/:id` no arquivo existente `app/api/employees/[id]/route.ts` com autenticação obrigatória, autorização admin e isolamento por `salon_id`. O retorno inclui dados cadastrais do funcionário e métricas (`total_services`, `total_commissions`) seguindo exatamente a regra da Função #20. Para evitar divergência de cálculo e manter performance/precisão em centavos, será criada uma função SQL dedicada via migration (`028_create_get_employee_detail.sql`) consumida por RPC no handler.

## Technical Context

**Language/Version**: TypeScript 5, Next.js 16.2.4 (App Router)  
**Primary Dependencies**: Supabase JS v2, Zod v3, React Query v5 (consumo futuro), shadcn/ui  
**Storage**: PostgreSQL (Supabase) + RPC SQL function para agregação de métricas  
**Testing**: Build + testes manuais do endpoint (quickstart)  
**Target Platform**: Backend API para dashboard web  
**Project Type**: Web SaaS multi-tenant  
**Performance Goals**: Resposta da consulta individual em < 1s em condições normais  
**Constraints**: Admin-only; resposta de `id` inválido deve ser `400 validation_error`; fora de escopo deve ser `404 not_found`; `user_id` sem profile público deve retornar `null`  
**Scale/Scope**: 1 migration SQL + 1 endpoint GET + ajuste de tipos compartilhados

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [X] **Arquitetura**: Next.js App Router, TypeScript strict, Supabase, Zod; endpoint em Route Handler já alinhado ao padrão do projeto.
- [X] **Multi-Tenancy**: Consulta filtrada por `salon_id` e `deleted_at IS NULL`; sem exposição de dados entre salões.
- [X] **Qualidade**: Contrato de validação explícito com Zod; valores de comissão mantidos em centavos na camada SQL e convertidos para reais na resposta.
- [X] **Segurança**: `service_role` somente em servidor (`createServiceRoleClient`), sem exposição de chaves no client.
- [X] **Segmentação**: API em `app/api/employees/[id]/route.ts`; tipos em `features/employees/types.ts`; sem acoplamento cruzado indevido.

## Project Structure

### Documentation (this feature)

```text
specs/021-get-employee-by-id/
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
└── 028_create_get_employee_detail.sql     # CRIAR

app/api/employees/[id]/route.ts            # MODIFICAR: adicionar export async function GET()

features/employees/
├── types.ts                               # MODIFICAR: adicionar EmployeeDetail
└── index.ts                               # OPCIONAL: exportar novo tipo, se necessário
```

**Structure Decision**: Backend-first no monólito Next.js existente, com contrato HTTP em Route Handler e cálculo agregado centralizado em função SQL para consistência com a feature de listagem.

## Phase 0: Research Output

Ver [research.md](research.md).

Decisões principais:
1. `GET` será implementado no mesmo `route.ts` já usado para `PUT`.
2. Métricas serão calculadas por RPC SQL dedicada para manter regra idêntica à Função #20.
3. `user_id` de resposta será `profiles.public_id`; fallback para `null` em inconsistência.
4. Contratos de erro seguirão padrão já estabelecido (`400 validation_error`, `401 unauthorized`, `403 forbidden`, `404 not_found`, `500 internal_error`).

## Phase 1: Design & Contracts

### 1) Migration SQL (RPC de detalhe)

Criar migration `028_create_get_employee_detail.sql` com função:

```sql
CREATE OR REPLACE FUNCTION public.get_employee_detail(
  p_salon_id uuid,
  p_employee_public_id integer
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH employee_base AS (
    SELECT
      e.id,
      e.public_id,
      e.name,
      e.email,
      e.phone,
      e.user_id,
      e.created_at
    FROM public.employees e
    WHERE e.salon_id = p_salon_id
      AND e.public_id = p_employee_public_id
      AND e.deleted_at IS NULL
    LIMIT 1
  ),
  metrics AS (
    SELECT
      COUNT(cti.id)::bigint AS total_services,
      COALESCE(
        ROUND(SUM((cti.price::numeric) * (COALESCE(s.commission_rate, 0) / 100.0))),
        0
      )::bigint AS total_commissions_cents
    FROM employee_base eb
    LEFT JOIN public.cashier_ticket_items cti
      ON cti.employee_id = eb.id
     AND cti.salon_id = p_salon_id
     AND cti.deleted_at IS NULL
    LEFT JOIN public.services s
      ON s.id = cti.service_id
  ),
  profile_ref AS (
    SELECT p.public_id AS user_public_id
    FROM employee_base eb
    LEFT JOIN public.profiles p
      ON p.user_id = eb.user_id
    LIMIT 1
  )
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM employee_base) THEN
      jsonb_build_object(
        'id', (SELECT public_id FROM employee_base),
        'name', (SELECT name FROM employee_base),
        'email', (SELECT email FROM employee_base),
        'phone', (SELECT phone FROM employee_base),
        'user_id', (SELECT user_public_id FROM profile_ref),
        'total_services', (SELECT total_services FROM metrics),
        'total_commissions', (SELECT total_commissions_cents FROM metrics),
        'created_at', to_char((SELECT created_at FROM employee_base) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      )
    ELSE NULL
  END;
$$;
```

### 2) Route Handler GET

Adicionar em `app/api/employees/[id]/route.ts`:

- Validação de parâmetro com `ParamsSchema` existente.
- Mesmo fluxo de autenticação/autorização do `PUT`:
  - `401 unauthorized` sem sessão/perfil inativo.
  - `403 forbidden` para não-admin.
- Chamada RPC:
  - `adminClient.rpc("get_employee_detail", { p_salon_id, p_employee_public_id: id })`
- Mapeamento de resposta:
  - `total_commissions` (centavos) -> reais com divisão por 100.
  - `user_id` null-safe conforme clarificação.
- Contrato de erros:
  - `400 validation_error` com `details: "id inválido"`.
  - `404 not_found` para inexistente/deletado/outro salão.
  - `500 internal_error` para falhas inesperadas.

### 3) Types

Atualizar `features/employees/types.ts` com:

```ts
export interface EmployeeDetail {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  user_id: number | null;
  total_services: number;
  total_commissions: number;
  created_at: string;
}
```

### 4) Artifacts gerados nesta fase

- [research.md](research.md)
- [data-model.md](data-model.md)
- [quickstart.md](quickstart.md)
- [contracts/api.md](contracts/api.md)

## Post-Design Constitution Check

- [X] Arquitetura: endpoint e validação seguem padrões existentes.
- [X] Multi-tenancy: filtro por salão é obrigatório e centralizado na função SQL.
- [X] Qualidade: precisão monetária mantida em centavos no banco; conversão para reais só na response.
- [X] Segurança: nenhuma chave sensível em client; operações com service role apenas server-side.
- [X] Segmentação: mudanças localizadas em API + migration + tipos do domínio.

## Complexity Tracking

Sem violações da constitution para esta feature.
