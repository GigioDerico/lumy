# Research: Listar Funcionários

**Branch**: `018-list-employees` | **Date**: 2026-04-22

## Decision 1: Identificador do funcionário na resposta — UUID ou integer?

- **Decision**: Usar `public_id` (integer, GENERATED ALWAYS AS IDENTITY) como `id` público na resposta da API, seguindo o padrão de `services`.
- **Rationale**: A spec mostra `id: 3` (integer) na response. A tabela `employees` atual usa UUID como PK interno — o mesmo dilema resolvido em `services`. A migration deve adicionar coluna `public_id integer GENERATED ALWAYS AS IDENTITY` e este será o campo `id` retornado na API. `customers` usa UUID público mas `services` introduziu `public_id`; o padrão mais recente é o de `public_id`.
- **Alternatives considered**: UUID — inconsistente com o que a spec define no response shape.

## Decision 2: Schema da tabela `employees` — colunas faltantes

- **Decision**: Migration adiciona `email text`, `phone text`, `user_id uuid REFERENCES auth.users`, `public_id integer GENERATED ALWAYS AS IDENTITY` à tabela `employees`.
- **Rationale**: A tabela `employees` criada em `006_create_appointments_tables.sql` é um stub mínimo (id, salon_id, name, deleted_at, created_at). A spec e o shape da response exigem email, phone, user_id. Também é necessário `public_id` para identificação pública (Decision 1).
- **Alternatives considered**: Nenhum — as colunas são obrigatórias para atender a spec.

## Decision 3: Schema da tabela `cashier_ticket_items` — colunas de métricas

- **Decision**: Migration adiciona `employee_id uuid REFERENCES employees(id)`, `service_id uuid REFERENCES services(id)`, `price integer` (centavos) à tabela stub `cashier_ticket_items`.
- **Rationale**: A query de métricas (`total_services` e `total_commissions`) faz JOIN em `cashier_ticket_items` por `employee_id` e precisa de `price` e `service_id` para calcular comissão. Sem essas colunas não é possível implementar as métricas da spec.
- **Alternatives considered**: Calcular comissões por `appointments` — mas a spec une ao fluxo de caixa (cashier_ticket_items), que é a fonte de verdade financeira.

## Decision 4: Implementação da query de listagem — RPC PL/pgSQL

- **Decision**: Criar função `get_employees_list(p_salon_id, p_search, p_limit, p_offset)` retornando `jsonb` com `{ employees, total_count }`, mesmo padrão de `get_customers_list` (migration 012).
- **Rationale**: GROUP BY + COUNT + SUM agregados com LEFT JOINs em várias tabelas não é expressável cleanly no query builder do Supabase JS. O padrão RPC já existe e foi validado em `customers`. SECURITY DEFINER garante que o acesso acontece com permissões do banco, isolado por `salon_id`.
- **Alternatives considered**: Query builder com `.select()` múltiplo — impossível sem RPC para agregações com LEFT JOIN.

## Decision 5: Localização do handler GET

- **Decision**: Criar `app/api/employees/route.ts` com `export async function GET()`, seguindo o padrão de `app/api/customers/route.ts`.
- **Rationale**: Módulo novo (`employees`), sem route handler existente. Padrão do projeto: `app/api/{recurso}/route.ts` para coleção, `app/api/{recurso}/[id]/route.ts` para item.
- **Alternatives considered**: Nenhum.

## Decision 6: Módulo de feature e componente UI

- **Decision**: Criar `features/employees/` com estrutura espelhada em `features/customers/`: `types.ts`, `index.ts`, `hooks/use-employees.ts`, `components/employees-list.tsx`. Página em `app/(dashboard)/funcionarios/page.tsx`. UI deve seguir o Lumy Design System (tokens Plum/Rose/Cream/Inter da pasta `lumy-design-system/`).
- **Rationale**: Consistência com todos os outros módulos. A UI de listagem segue o mesmo padrão visual de `customers-list.tsx` (avatar com iniciais, métricas, busca, paginação) mas com ícones e métricas de funcionário (total_services, total_commissions). Lumy Design System define os tokens de cor e tipografia.
- **Alternatives considered**: Nenhum — estrutura feature-first é mandatória pela constituição.

## Decision 7: Autenticação e autorização

- **Decision**: Somente `role === "admin"` tem acesso; recepcionistas recebem 403. Usar `createServerClient` (auth) + `createServiceRoleClient` (profile + RPC).
- **Rationale**: A spec é explícita — FR-001 restringe a administradores. Diferente de clientes (admin + recepcionista), funcionários são dado mais sensível da gestão interna.
- **Alternatives considered**: Incluir recepcionista — descartado pela spec.
