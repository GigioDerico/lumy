# Implementation Plan: Listar Comandas Abertas

**Branch**: `035-list-open-commands` | **Date**: 2026-04-23 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/035-list-open-commands/spec.md`

## Summary

Corrigir o handler `GET /api/commands/open` existente em `app/api/commands/open/route.ts` para que `items_count` exclua itens de comanda com `deleted_at IS NOT NULL`. A rota já existe e implementa corretamente auth, controle de acesso (admin/receptionist), isolamento por `salon_id`, JOIN com customers e ordenação por `open_time DESC`. O único gap é que o SELECT de `cashier_ticket_items` não inclui `deleted_at`, fazendo com que itens soft-deleted sejam contados erroneamente.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS client, Zod (já presente)  
**Storage**: Supabase PostgreSQL — tabelas `cashier_tickets`, `customers`, `cashier_ticket_items` (somente leitura)  
**Target Platform**: Next.js Route Handler em `app/api/commands/open/route.ts` (existente — MODIFICAR)  
**Project Type**: Web service — Route Handler REST, GET  
**Performance Goals**: Resposta < 1s (SC-001); volume típico < 50 comandas abertas simultâneas  
**Constraints**: Isolamento por `salon_id`; JWT obrigatório; TypeScript strict; sem migrations

## Constitution Check

- [x] **Arquitetura**: Route Handler GET justificado (endpoint REST consumido por POS client); TypeScript strict; Supabase; Zod presente na rota
- [x] **Multi-Tenancy**: Lookup por `salon_id` do profile; comandas isoladas por salão
- [x] **Qualidade**: Sem `any` implícito; `total_amount` em centavos → reais (÷ 100); sem datas no cliente
- [x] **Segurança**: Service role key apenas no handler (server-side); sem mutações financeiras nesta feature
- [x] **Segmentação**: Route em `app/api/commands/`; tipos em `features/commands/types.ts`; hook em `features/commands/hooks/`

**Violation justificada**: Route Handler em vez de Server Action — endpoint REST consumido por clientes POS (não Server Action).

## Project Structure

### Documentation (this feature)

```text
specs/035-list-open-commands/
├── plan.md              ← este arquivo
├── research.md          ✓
├── data-model.md        ✓
├── quickstart.md        ✓
├── contracts/api.md     ✓
└── tasks.md             (gerado por /speckit-tasks)
```

### Source Code

```text
app/api/commands/open/
└── route.ts                                              ← MODIFICAR (GET handler — items_count fix)

features/commands/
├── types.ts                                              ← sem alterações necessárias
├── hooks/
│   └── use-open-commands.ts                              ← sem alterações necessárias
└── index.ts                                              ← sem alterações necessárias
```

## Implementation Details

### Gap identificado: `items_count` com itens soft-deleted

**Problema**: O SELECT atual:
```typescript
cashier_ticket_items!cashier_ticket_id ( id )
```
retorna TODOS os itens (incluindo soft-deleted), causando `items_count` incorreto.

**Solução**: Incluir `deleted_at` no SELECT dos itens e filtrar no mapeamento:
```typescript
// SELECT modificado:
cashier_ticket_items!cashier_ticket_id ( id, deleted_at )

// Tipo RawRow modificado:
cashier_ticket_items: { id: string; deleted_at: string | null }[];

// Mapeamento modificado:
items_count: row.cashier_ticket_items.filter((item) => item.deleted_at === null).length,
```

### Nenhuma alteração necessária em:

- Auth e controle de acesso (`ALLOWED_ROLES`, `getAuthenticatedProfile`) — corretos
- Filtros da query principal (`is_paid = false`, `deleted_at IS NULL`, `salon_id`) — corretos
- JOIN com `customers` — correto
- Ordenação `open_time DESC` — correta
- Conversão `total_amount / 100` — correta
- POST handler (abrir comanda) — não escopo desta feature

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|--------------------------------------|
| Route Handler (não Server Action) | Endpoint REST do POS | Server Actions não acessíveis por clientes POS externos |
