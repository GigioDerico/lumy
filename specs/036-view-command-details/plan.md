# Implementation Plan: Visualizar Comanda Detalhes

**Branch**: `036-view-command-details` | **Date**: 2026-04-24 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/036-view-command-details/spec.md`

## Summary

Implementar `GET /api/commands/[id]` para retornar os detalhes completos de uma comanda do salão autenticado: cabeçalho da comanda, dados do cliente (quando houver) e itens com serviço/profissional/preço. Endpoint somente leitura, sem migrations. O endpoint deve exigir JWT e permitir apenas `admin` e `cashier`.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS client, Zod, React Query v5 (para consumo opcional)  
**Storage**: Supabase PostgreSQL — tabelas `cashier_tickets`, `cashier_ticket_items`, `customers`, `services`, `employees`, `profiles`  
**Target Platform**: Next.js Route Handler dinâmico em `app/api/commands/[id]/route.ts`  
**Project Type**: Web service — Route Handler REST, GET  
**Performance Goals**: Resposta < 1s para payload típico de comanda (até ~20 itens)  
**Constraints**: Isolamento por `salon_id`; JWT obrigatório; TypeScript strict; sem migrations; preço em centavos no DB e reais na resposta

## Constitution Check

- [x] **Arquitetura**: Route Handler GET justificado (endpoint REST consumido por web/mobile); TypeScript strict; Supabase; Zod para params
- [x] **Multi-Tenancy**: Comanda filtrada por `salon_id` do profile autenticado; nenhum acesso cross-tenant
- [x] **Qualidade**: Sem `any` implícito; dinheiro em centavos no banco e conversão para reais na resposta; datas em UTC
- [x] **Segurança**: Service role somente no servidor; sem exposição de chave no cliente; endpoint com auth + controle de papel
- [x] **Segmentação**: Rota em `app/api/commands/`; tipos/hook no módulo `features/commands`

**Violation justificada**: Route Handler em vez de Server Action — contrato REST explícito para consumo por clientes HTTP.

## Project Structure

### Documentation (this feature)

```text
specs/036-view-command-details/
├── plan.md              ← este arquivo
├── research.md          ✓
├── data-model.md        ✓
├── quickstart.md        ✓
├── contracts/api.md     ✓
└── tasks.md             (gerado por /speckit-tasks)
```

### Source Code

```text
app/api/commands/[id]/
└── route.ts                                             ← NOVO

features/commands/
├── types.ts                                             ← MODIFICAR (CommandDetailsItem/Response)
├── hooks/
│   └── use-command-details.ts                           ← NOVO (consumo do endpoint)
└── index.ts                                             ← MODIFICAR (export do hook/tipos)
```

## Implementation Details

### Route Handler `GET /api/commands/[id]`

**Parâmetros dinâmicos**: `{ params: Promise<{ id: string }> }`

**Schema de validação**:
```typescript
const ParamsSchema = z.object({
  id: z.string().uuid("id da comanda inválido"),
});
```

**Fluxo**:

1. Validar sessão (`supabase.auth.getUser`) → 401 `unauthorized`
2. Buscar profile (`role`, `salon_id`) via service role
3. Autorizar papéis `admin` e `cashier` → 403 `forbidden` para demais
4. Buscar comanda por `id`, `salon_id`, `deleted_at IS NULL`
5. Se não encontrou → 404 `not_found`
6. Buscar itens da comanda (`deleted_at IS NULL`) com JOIN de `services` e `employees`
7. Mapear resposta para contrato (`price` em reais, `customer` objeto ou `null`)
8. Retornar 200

### Nota sobre `quantity`

O schema atual de `cashier_ticket_items` não possui coluna `quantity`. Para atender o contrato da função #34 sem migration, cada linha de item será retornada com `quantity: 1`.

### Tipos sugeridos (`features/commands/types.ts`)

```typescript
export interface CommandDetailsItem {
  id: string;
  service: { id: string; name: string };
  employee: { id: string; name: string } | null;
  price: number; // reais
  quantity: number; // 1 (enquanto não existir coluna no banco)
}

export interface CommandDetailsResponse {
  id: string;
  customer_id: string | null;
  customer: {
    name: string;
    phone: string | null;
    email: string | null;
  } | null;
  open_time: string;
  total_amount: number;
  items: CommandDetailsItem[];
  is_paid: boolean;
}
```

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|--------------------------------------|
| Route Handler (não Server Action) | Endpoint REST público interno da aplicação | Server Action não oferece contrato HTTP consumível por múltiplos clientes |
