# Research: Operação de Recepção

## Decisions

### 1. Reutilizar `appointments` em vez de criar nova tabela
- **Decision**: Adicionar coluna `arrived_at` (timestamptz, nullable) à tabela `public.appointments`.
- **Rationale**: A recepção opera sobre os mesmos agendamentos do dia. Criar uma tabela separada (`reception_log`) adicionaria JOINs desnecessários e complexidade de sincronização. A coluna `arrived_at` é suficiente para marcar chegada sem poluir o modelo.
- **Alternatives considered**: Tabela `reception_events` com `appointment_id`, `event_type`, `created_at`. Rejeitada porque adiciona indireção sem benefício — a chegada é um atributo simples do atendimento.

### 2. Route Handlers em vez de Server Actions para os endpoints
- **Decision**: Usar Route Handlers (`app/api/operacao/recepcao/route.ts` e `app/api/operacao/recepcao/chegada/route.ts`).
- **Rationale**: A spec exige endpoints REST explícitos (`GET /api/operacao/recepcao`, `POST /api/operacao/recepcao/chegada`). Route Handlers são o padrão do projeto para endpoints que não são mutations diretas de formulário. O hook `use-today-appointments` já consome Route Handlers com `fetch`.
- **Alternatives considered**: Server Actions (`"use server"`). Rejeitado porque o frontend usa TanStack Query com `fetch` e a spec nomeia endpoints HTTP explicitamente.

### 3. Idempotência do POST chegada via `arrived_at IS NULL` check no UPDATE
- **Decision**: Usar UPDATE com filtro `arrived_at IS NULL` e verificar `rowCount === 1`.
- **Rationale**: Isso garante que chamadas concorrentes não dupliquem o evento. A segunda chamada retorna sucesso idempotente (200 com os dados já existentes) ou conflito controlado (409), dependendo da preferência da UI.
- **Alternatives considered**: Transação explícita com SELECT FOR UPDATE. Rejeitada porque o filtro no UPDATE já é atômico no Postgres e mais simples.

### 4. Toast com `sonner`
- **Decision**: Adicionar `sonner` ao projeto para toasts de confirmação.
- **Rationale**: O projeto não tem sistema de toast atualmente. A spec exige toast após registro de chegada. `sonner` é o padrão recomendado pelo shadcn/ui, leve e acessível.
- **Alternatives considered**: Toast custom com Radix. Rejeitado porque `sonner` é mais rápido de integrar e já testado com shadcn.

### 5. Layout responsivo: cards em mobile, lista em tablet, grid em desktop
- **Decision**: Usar Tailwind grid com `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` para os atendimentos.
- **Rationale**: O `recepcao/page.tsx` já usa esse padrão para KPIs. Replicar para os cards de atendimento mantém consistência visual. Em mobile cada card empilha; em tablet 2 colunas; em desktop 3 colunas.
- **Alternatives considered**: Tabela tradicional em tablet/desktop. Rejeitada porque a spec prefere cards em mobile e grid em desktop, e tabelas perdem ação inline de forma elegante.

### 6. Timezone do dia operacional
- **Decision**: Usar `America/Sao_Paulo` como timezone padrão, igual ao endpoint `GET /api/appointments/today`.
- **Rationale**: O projeto já usa `getSpDayBoundsUTC()` para calcular início/fim do dia. Manter consistência até que haja timezone configurável por salão.
- **Alternatives considered**: UTC puro. Rejeitado porque o salão opera em horário local e a recepção precisa do "dia de hoje" no contexto brasileiro.
