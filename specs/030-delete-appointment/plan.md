# Implementation Plan: Deletar Agendamento

**Branch**: `030-delete-appointment` | **Date**: 2026-04-23 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/030-delete-appointment/spec.md`

## Summary

Implementar o endpoint `DELETE /api/appointments/:id` para executar soft delete (`deleted_at`) em agendamentos, com autenticação JWT obrigatória, autorização restrita a `admin`, isolamento por `salon_id` e resposta de sucesso padronizada. A implementação será feita no route handler existente `app/api/appointments/[id]/route.ts`, adicionando o método `DELETE` sem alterar os fluxos de update já existentes.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS v2, Zod, PostgreSQL (Supabase)  
**Storage**: Tabela `appointments` com soft delete via `deleted_at`  
**Testing**: `npm run build` + validações manuais via quickstart  
**Target Platform**: Route Handler backend em Next.js (`/api/*`)  
**Project Type**: Web SaaS multi-tenant (API REST)  
**Performance Goals**: Deleção lógica em < 1 segundo  
**Constraints**: DELETE admin-only; escopo estrito por `salon_id`; sem `any` implícito; sem deleção física  
**Scale/Scope**: 1 endpoint DELETE no handler existente + documentação de contrato

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [X] **Arquitetura**: Route Handler App Router com TypeScript strict e Zod.
- [X] **Multi-Tenancy**: Soft delete filtrado por `salon_id` e `deleted_at IS NULL`.
- [X] **Qualidade**: Contratos de erro explícitos e sem tipagem frouxa.
- [X] **Segurança**: Autorização admin-only no servidor; sem chaves expostas ao client.
- [X] **Segmentação**: Alteração confinada ao módulo de appointments e docs da feature.

## Project Structure

### Documentation (this feature)

```text
specs/030-delete-appointment/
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
app/api/appointments/[id]/route.ts              # MODIFICAR: adicionar método DELETE

features/appointments/
└── types.ts                                    # OPCIONAL: tipos de resposta de delete (se necessário)
```

**Structure Decision**: Reutilizar o route handler já existente de agendamentos por ID (`[id]/route.ts`), mantendo o escopo backend-only e sem mudanças de UI nesta função.

## Phase 0: Research Output

Ver [research.md](research.md).

Decisões principais:
1. Implementar `DELETE` no handler existente `app/api/appointments/[id]/route.ts`.
2. Manter validação de `id` alinhada ao padrão atual do endpoint por ID.
3. Aplicar soft delete com `deleted_at` e filtro por `salon_id`.
4. Restrição de permissão para role `admin`.
5. Retorno de sucesso fixo: `"Agendamento deletado com sucesso"`.

## Phase 1: Design & Contracts

### 1) Route Handler DELETE

Arquivo: `app/api/appointments/[id]/route.ts`

Fluxo:
1. Validar `params.id`.
2. Autenticar sessão (`createServerClient`) -> `401 unauthorized`.
3. Carregar perfil ativo (`createServiceRoleClient`) -> `401` sem perfil ativo, `403` para role diferente de `admin`.
4. Executar update de soft delete em `appointments` com escopo por `id + salon_id + deleted_at IS NULL`.
5. Se nenhum registro for afetado, retornar `404 not_found`.
6. Em sucesso, retornar `200` com `{ "message": "Agendamento deletado com sucesso" }`.
7. Falhas inesperadas -> `500 internal_error`.

### 2) Artifacts gerados nesta fase

- [research.md](research.md)
- [data-model.md](data-model.md)
- [quickstart.md](quickstart.md)
- [contracts/api.md](contracts/api.md)

## Post-Design Constitution Check

- [X] Arquitetura aderente ao App Router + Zod + Supabase.
- [X] Multi-tenancy preservada (`salon_id` no filtro de soft delete).
- [X] Segurança por autorização admin-only no servidor.
- [X] Contrato de erros e sucesso fechado e testável.
- [X] Sem mudanças de UI fora do escopo da função.

## Complexity Tracking

Sem violações da constitution para esta feature.
