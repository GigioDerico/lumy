# Research: Listar Comandas Abertas (035)

## Decisão 1: Rota já existente — atualizar vs. recriar

**Decision**: Atualizar `app/api/commands/open/route.ts` (GET handler existente) em vez de criar nova rota.

**Rationale**: A rota `GET /api/commands/open` já existe e implementa o fluxo principal corretamente: auth, controle de acesso por role, isolamento por `salon_id`, JOIN com customers, ORDER BY open_time DESC. O único gap é que `cashier_ticket_items!cashier_ticket_id ( id )` não filtra `deleted_at IS NULL`, causando `items_count` incorreto quando há itens soft-deleted.

**Alternatives considered**: Criar rota nova — rejeitado; a rota existente já cobre todos os FRs, seria duplicação.

---

## Decisão 2: Filtrar itens deletados nos itens relacionados (Supabase JS)

**Decision**: Usar a sintaxe de filtro em related tables do PostgREST: `cashier_ticket_items!cashier_ticket_id(id).is(deleted_at, null)` não é suportada diretamente no `.select()` como string — a solução correta é usar o parâmetro de filtro adicional na sintaxe PostgREST `cashier_ticket_items!cashier_ticket_id(id)` junto com `not.is(deleted_at, null)` via query filter on embedded resource, ou contar via query separada.

**Decision revisada**: A forma mais simples e segura é filtrar no lado da aplicação após receber os dados, ou usar a sintaxe PostgREST para filtro embutido com `!inner` + `not.is`. Porém, a abordagem mais compatível com o Supabase JS client v2 é fazer um LEFT JOIN filtered: selecionar `cashier_ticket_items!cashier_ticket_id(id, deleted_at)` e filtrar no mapeamento (`item.deleted_at === null`).

**Rationale**: Evita dependência de sintaxe PostgREST avançada que pode não estar totalmente suportada no client JS; código explícito e testável.

**Alternatives considered**: Query separada para contar itens — rejeitado; aumentaria número de roundtrips; o volume é pequeno (<50 comandas com <20 itens cada).

---

## Decisão 3: Escopo da feature — GET only vs GET + POST

**Decision**: Esta feature (035) cobre apenas o GET handler. O POST (abrir comanda) já existe e já funciona corretamente — não precisa de alteração.

**Rationale**: O spec da função #33 define apenas o endpoint GET. O POST foi implementado em features anteriores. Não regredir funcionalidade existente.

---

## Decisão 4: `items_count` — contagem no banco vs. no app

**Decision**: Buscar `cashier_ticket_items!cashier_ticket_id(id, deleted_at)` e calcular `items_count` no mapeamento JavaScript filtrando `deleted_at === null`.

**Rationale**: Supabase JS client não suporta filtro em embedded relations de forma nativa via `.select()` string puro. Trazer o `deleted_at` dos itens e filtrar no app é simples, explícito e sem dependências adicionais. O volume é controlado (tipicamente < 20 itens por comanda).

**Alternatives considered**: Supabase RPC (função SQL) para calcular contagem — rejeitado; adiciona complexidade desnecessária para um volume pequeno.

---

## Decisão 5: Localização dos tipos

**Decision**: Tipos `OpenCommand`, `OpenCommandsResponse` já existem em `features/commands/types.ts` e estão corretos. Nenhum tipo novo é necessário para esta feature.

**Rationale**: A estrutura de resposta (`count`, `open_commands[]` com `id`, `customer`, `open_time`, `total_amount`, `items_count`) já está tipada. O hook `useOpenCommands` já existe em `features/commands/hooks/use-open-commands.ts`.
