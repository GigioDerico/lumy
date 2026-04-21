# Research: Buscar Cliente por ID

**Branch**: `010-get-customer-detail` | **Date**: 2026-04-21

## Decisões Técnicas

---

### 1. Estratégia de Query: RPC PL/pgSQL

**Decision**: Criar RPC `get_customer_detail(p_customer_id uuid, p_salon_id uuid) RETURNS jsonb` que retorna o perfil completo + métricas + histórico em uma única chamada ao banco.

**Rationale**: O response requer agregações (COUNT, SUM, MAX) e um array aninhado (`service_history`) com JOINs em 3 tabelas (`appointments`, `services`, `employees`). PostgREST não suporta essa estrutura em uma única query REST. O padrão do projeto já usa RPC para `get_customers_list` — consistente e eficiente.

**Alternatives considered**:
- Múltiplas queries separadas no Route Handler (customer + metrics + history): 3 roundtrips ao banco, mais lento e mais código
- View materializada: overhead de manutenção desnecessário para um endpoint de detalhe de uso ocasional

---

### 2. Fonte de Preço em `service_history`

**Decision**: Usar `COALESCE(ct.total_amount, s.price)` como `price` em cada entrada do histórico, onde `ct` é o `cashier_ticket` vinculado ao agendamento (`appointment_id`) e `s` é o serviço.

**Rationale**: `cashier_tickets.total_amount` representa o valor efetivamente cobrado pela consulta (o "valor cobrado" da spec). O fallback para `services.price` cobre o caso raro de agendamento finalizado sem cashier_ticket. Ambos estão em centavos — dividir por 100 na camada de aplicação para retornar reais.

**Alternatives considered**:
- Sempre usar `services.price`: ignora descontos e cobranças personalizadas aplicadas no caixa
- Somente `cashier_tickets.total_amount` sem fallback: retorna null para edge cases

---

### 3. Rota da API: GET no mesmo arquivo do PUT

**Decision**: Adicionar `export async function GET()` em `app/api/customers/[id]/route.ts` — mesmo arquivo criado pela feature #11 (PUT /api/customers/:id).

**Rationale**: Next.js App Router suporta múltiplos handlers no mesmo arquivo de rota (`GET`, `PUT`, `DELETE`, etc.). Manter os handlers de um mesmo recurso no mesmo arquivo é o padrão correto. A feature #12 depende da criação do arquivo pela feature #11.

**Alternatives considered**:
- Arquivo separado: impossível no App Router — um segmento de rota só pode ter um `route.ts`

---

### 4. Página Frontend: Server Component com Client Component aninhado

**Decision**: Criar `app/(dashboard)/clientes/[id]/page.tsx` como Server Component que faz o fetch inicial via `fetch('/api/customers/[id]')` server-side. O resultado é passado como prop para o Client Component `CustomerDetail` que gerencia interações (ex: botão Editar → abre `EditCustomerDialog`).

**Rationale**: Server Component para o fetch inicial garante SSR sem loading state; Client Component para interatividade. Padrão estabelecido pelo `app/(dashboard)/clientes/page.tsx` da feature #9.

**Alternatives considered**:
- Pure Client Component com `useQuery`: primeiro render vazio, pior UX para dados estáticos
- `useCustomerDetail` hook com React Query: alternativa válida se precisarmos de revalidação automática; desnecessário para perfil de cliente (dados mudam raramente)

---

### 5. Navegação da Listagem para o Detalhe

**Decision**: Tornar o nome do cliente na `CustomersList` um link `<Link href={/clientes/${id}}>` do Next.js.

**Rationale**: Client-side navigation (sem full reload). Simples de implementar — substitui o elemento `<span>` do nome por `<Link>`. Padrão Next.js para navegação interna.

**Alternatives considered**:
- Botão "Ver detalhes" em cada linha: ocupa mais espaço; clicar no nome é UX mais natural
- `router.push` em `onClick`: desnecessário quando um simples `<Link>` resolve

---

### 6. Limite do `service_history` e Ordenação

**Decision**: `LIMIT 50 ORDER BY a.start_time DESC` na subquery do RPC.

**Rationale**: 50 atendimentos finalizados representa mais de um ano de frequência para a maioria das clientes (1x/semana = 52/ano). Sem paginação nesta versão, como documentado na spec. Ordenação decrescente prioriza os mais recentes.

**Alternatives considered**:
- Sem limite: risco de timeouts para clientes muito antigas com centenas de atendimentos
- Paginação no histórico: complexidade extra; 50 é suficiente para o caso de uso

---

### 7. Coluna `service_id` em `appointments` é UUID

**Decision**: O JOIN para `service_name` e `employee_name` usa `services.id` e `employees.id` respectivamente, ambos UUIDs. Se o serviço ou funcionário foi soft-deleted, o JOIN ainda retorna o nome (tabela não filtra por `deleted_at` no JOIN — apenas usa `LEFT JOIN`).

**Rationale**: Preserva o histórico mesmo após remoção de serviços/funcionários. `LEFT JOIN` garante que a linha de histórico não desaparece se o serviço foi removido; o nome pode ficar null nesse caso — retornar null é aceitável.

**Alternatives considered**:
- INNER JOIN (omitir histórico de serviços removidos): perde dados históricos, incorreto
- Desnormalizar o nome do serviço no momento do agendamento: requereria schema change em `appointments`
