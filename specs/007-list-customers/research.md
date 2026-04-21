# Research: Listar Clientes

**Branch**: `007-list-customers` | **Date**: 2026-04-21

## Decisões Técnicas

---

### 1. Estratégia de Query com Agregações

**Decision**: Usar Supabase RPC (função PL/pgSQL) em vez de PostgREST nested select.

**Rationale**: A query requer `COUNT(a.id) FILTER (WHERE a.deleted_at IS NULL)`, `MAX(a.end_time) FILTER (WHERE a.status = 'Finalizado')` e `SUM(ct.total_amount)` — agregações que PostgREST `.select()` não suporta diretamente. Uma função `get_customers_list(p_salon_id, p_search, p_limit, p_offset)` executada via `supabase.rpc()` permite SQL arbitrário com controle total.

**Alternatives considered**:
- PostgREST nested select: não suporta COUNT/SUM/MAX com FILTER nas relações
- Query N+1 (buscar customers depois agregar por JS): inaceitável para paginação correta
- View materializada: overhead de manutenção desnecessário para este volume

---

### 2. Contagem Total para Paginação

**Decision**: Usar segunda query `SELECT COUNT(*) FROM customers WHERE ...` dentro da mesma função RPC, retornando `total_count` no resultado.

**Rationale**: Permite calcular `pages = ceil(total / limit)` sem round-trip extra. A função retorna um JSONB com `{ customers: [...], total_count: N }`.

**Alternatives considered**:
- `COUNT(*) OVER()` (window function): funciona mas duplica o count em cada row, requer post-processing
- Duas chamadas HTTP separadas: dobra a latência

---

### 3. Migração da Tabela customers

**Decision**: Criar migration `011_update_customers_add_crm_fields.sql` com `ALTER TABLE customers ADD COLUMN IF NOT EXISTS email text` e `ADD COLUMN IF NOT EXISTS preferences jsonb`.

**Rationale**: A tabela `customers` foi criada como stub na migration 006 sem esses campos. O módulo CRM exige email para busca e preferences para ficha do cliente.

**Alternatives considered**:
- Tratar como campos opcionais sem migrar: impossível — `email` e `preferences` estão no response shape da spec

---

### 4. Parâmetros da Função RPC

**Decision**: Signature `get_customers_list(p_salon_id uuid, p_search text, p_limit integer, p_offset integer) RETURNS jsonb`

**Rationale**: JSONB permite retornar `{ customers: [...], total_count: N }` em uma única chamada. Parâmetros nomeados com prefixo `p_` evitam conflito com nomes de colunas.

**Alternatives considered**:
- `RETURNS TABLE`: mais verbose na chamada RPC; requer dois tipos distintos de resultado (array + scalar)
- `RETURNS SETOF`: mesma limitação de não combinar array + count facilmente

---

### 5. Zod na Route Handler

**Decision**: Validar `page`, `limit`, `search` com Zod; retornar 400 para `limit > 100` ou `limit < 1`.

**Rationale**: Padrão do projeto (constitution §I). `page` padrão 1, `limit` padrão 20. `search` opcional, `""` equivale a `null` (sem filtro).

**Alternatives considered**:
- Validação manual: proibida pela constitution

---

### 6. total_spent em reais

**Decision**: A função RPC retorna `total_spent` como inteiro (centavos). O Route Handler divide por 100 antes de retornar.

**Rationale**: Padrão do projeto — dinheiro em centavos no banco, reais na API (conforme features anteriores).

---

### 7. Tokens Visuais Lumy

**Decision**: Seguir o padrão estabelecido em features/appointments e features/commands:
- Container: `rounded-2xl border border-border/60 bg-card shadow-sm`
- Linha da tabela: `hover:bg-muted/50`
- Avatar placeholder: `rounded-full bg-muted size-8 flex items-center justify-center`
- Badge de total_spent: `tabular-nums text-sm font-semibold`
- Search input: `Input` do shadcn/ui com ícone `Search` de lucide-react

**Alternatives considered**: N/A — design system estabelecido
