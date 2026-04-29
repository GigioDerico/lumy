# Research: Unificação da Tela de Comandas

## 1. Estado atual do schema de dados

**Decision**: Reutilizar a tabela `cashier_tickets` como entidade "Comanda" — nenhuma nova tabela será criada.

**Rationale**: A tabela já possui todas as colunas necessárias:
- `id` (uuid), `public_id` (integer, base para CMD-XXXX)
- `salon_id` (uuid, NOT NULL) — multi-tenancy garantido
- `appointment_id` (uuid, FK nullable para appointments) — vínculo já existe desde migration 007
- `status` (text, CHECK constraint) — adicionado em migration 046 com valores: `em_aberto`, `em_atendimento`, `aguardando_pagamento`, `finalizada`, `cancelada`
- `deleted_at` (timestamptz) — soft delete
- `open_time` / `closed_at` — timestamps para filtro de período

**Mapeamento kanban ↔ DB:**
| Coluna Kanban | Status DB |
|---|---|
| Abertas | `em_aberto` |
| Em Atendimento | `em_atendimento` |
| Fechadas | `finalizada` |
| (não exibido) | `aguardando_pagamento`, `cancelada` |

**Alternatives considered**: Criar nova tabela `comandas` separada — rejeitado porque duplicaria dados e quebraria integrações existentes com `cashier_ticket_items` e `payments`.

---

## 2. Estratégia de features: merge recepcao + commands

**Decision**: Criar `features/comandas/` como nova feature unificada. Deprecar `features/recepcao/` e `features/commands/`. A rota `/recepcao` será substituída por `/comandas`.

**Rationale**:
- `features/recepcao/` gerencia lista de agendamentos do dia + registro de chegada — conteúdo a ser incorporado na tela de Agenda (botão "Criar Comanda")
- `features/commands/` gerencia abertura/fechamento de comandas — conteúdo a ser refatorado como kanban
- A unificação segue a Constitution (feature-first, imports via `index.ts`)

**Alternatives considered**: Manter recepcao e commands separados e criar uma terceira feature — rejeitado por aumentar fragmentação e não resolver a confusão de UX.

---

## 3. Drag-and-drop no kanban

**Decision**: Usar `@dnd-kit/core` + `@dnd-kit/sortable` para drag-and-drop acessível.

**Rationale**: Já é a biblioteca padrão para drag-and-drop em projetos React/Next.js modernos. É acessível (ARIA), leve, e compatível com Server/Client Components do App Router. Não requer instalação de novas dependências pesadas.

**Alternatives considered**:
- `react-beautiful-dnd` — descontinuada pelo Atlassian
- `react-dnd` — mais complexo, sem suporte nativo a acessibilidade
- CSS puro (mousedown/mousemove) — não acessível

---

## 4. Query de KPIs e kanban com filtro de período

**Decision**: Criar uma nova função Supabase RPC `get_comandas_board` que retorna KPIs + cards filtrados por `salon_id`, `start_date`, `end_date` (e opcionalmente `employee_id`).

**Rationale**: Consolida dois roundtrips em um. A filtragem por período acontece no banco (WHERE `open_time BETWEEN start AND end`). O campo de referência temporal é `open_time` (data de criação da comanda), não `closed_at`, para incluir comandas abertas no período.

**Alternatives considered**: Duas queries separadas (KPIs + lista) via React Query — mais simples mas menos eficiente; mantido como fallback se a RPC for complexa demais para a primeira iteração.

---

## 5. Filtro de visibilidade por role

**Decision**: O filtro de `employee_id` no kanban será aplicado automaticamente no lado do servidor com base no `profile.role`:
- `admin` / `receptionist` → sem filtro (vê todos)
- `professional` → filtra por `employee_id` do profissional logado

**Rationale**: Alinha com a Constitution (RLS é a fonte de verdade) e com a clarificação Q2. O Server Action que alimenta o kanban receberá o `profile` do usuário autenticado e aplicará o filtro server-side.

---

## 6. Período padrão do kanban

**Decision**: Semana atual = segunda-feira 00:00 até domingo 23:59 no fuso do salão (America/Sao_Paulo por padrão).

**Rationale**: date-fns-tz já é dependência do projeto. `startOfWeek` com `{ weekStartsOn: 1 }` retorna segunda. Datas enviadas para o banco sempre em UTC.

---

## 7. Número público da comanda (CMD-XXXX)

**Decision**: O campo `public_id` (integer, já existente) é o número sequencial. A formatação `CMD-{public_id.toString().padStart(4, '0')}` acontece no client.

**Rationale**: Não requer alteração de schema. `public_id` já é gerado por trigger no banco (migration 035).
