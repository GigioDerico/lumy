# Research: Listar Agendamentos

**Branch**: `022-list-appointments` | **Date**: 2026-04-22

## Decision 1: Localização do handler GET

- **Decision**: Criar `app/api/appointments/route.ts` com `export async function GET()`.
- **Rationale**: O diretório `app/api/appointments/` já existe (contém `today/route.ts`). O novo handler é a rota de coleção `/api/appointments` — arquivo separado de `today/`. Padrão do projeto: coleção em `route.ts`, sub-recursos em subdiretórios.
- **Alternatives considered**: Adicionar ao `today/route.ts` — impossível, rota diferente; usar RPC — desnecessário, query builder cobre o caso de uso.

## Decision 2: Estrutura da tabela `appointments` — o que já existe

- **Decision**: A tabela já tem `id (uuid), salon_id, customer_id, service_id, employee_id, status, start_time, end_time, deleted_at, created_at`. Falta apenas `notes text NULL`. Nenhum `public_id` necessário — o padrão do endpoint `today/route.ts` já usa UUID como id externo para agendamentos.
- **Rationale**: Consistência com `today/route.ts` que usa `id: string` (UUID). Adicionar `public_id` à tabela appointments exigiria também adicionar a customers e services para manter integridade do response shape. Escopo amplo demais para esta feature.
- **Alternatives considered**: Adicionar `public_id` integer — escopo excessivo; exigiria refatorar `today/route.ts` e tipos existentes.

## Decision 3: Migration 029 — adicionar `notes` à tabela `appointments`

- **Decision**: Criar `supabase/migrations/029_appointments_add_notes.sql`: `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS notes text;`
- **Rationale**: A coluna `notes` está na response esperada e no SQL da spec original. Não existe na migration 006. Adição simples sem breaking changes.
- **Alternatives considered**: Omitir `notes` da response — inconsistente com a spec.

## Decision 4: Status "Finalizado" (não "Concluído")

- **Decision**: O valor canônico do status de conclusão é `"Finalizado"` (conforme CHECK constraint em migration 006 e `today/route.ts`). A spec assumiu "Concluído" incorretamente.
- **Rationale**: O banco de dados define: `CHECK (status IN ('Confirmado', 'Pendente', 'Finalizado', 'Cancelado'))`. O código existente em `today/route.ts` e `types.ts` usa "Finalizado". A spec será corrigida no plan.
- **Alternatives considered**: "Concluído" — viola o CHECK constraint do banco.

## Decision 5: Abordagem de query — Supabase query builder (não RPC)

- **Decision**: Usar Supabase query builder com `.select("id, status, start_time, end_time, notes, created_at, customers(id, name, phone), services(id, name, duration_minutes, price), employees(public_id, name)")`. Duas queries: COUNT para total, DATA com limit/offset.
- **Rationale**: O padrão do `today/route.ts` usa query builder com nested selects para appointments — funciona perfeitamente. RPC só é necessário quando há GROUP BY ou agregações complexas (caso de `get_employees_list`). A paginação de appointments não exige agregação.
- **Alternatives considered**: PL/pgSQL RPC — overhead desnecessário; query builder com `.count("exact")` é mais simples e mantido no lado TypeScript.

## Decision 6: employee_id e customer_id nos filtros — UUID strings

- **Decision**: Os parâmetros `employee_id` e `customer_id` na query string aceitam UUID strings (padrão do `today/route.ts`). Validados com `z.string().uuid()`.
- **Rationale**: O `today/route.ts` já define `employee_id: z.string().uuid()`. Manter consistência evita confusão entre os dois endpoints de agendamentos. Customers não têm `public_id` — UUID é o único identificador público disponível.
- **Alternatives considered**: Integer `public_id` para employee — quebraria a consistência com `today/route.ts`; exigiria lookups adicionais.

## Decision 7: Perfil "professional" — filtro automático por employee_id

- **Decision**: Quando `profile.role === "professional"`, buscar o UUID do funcionário via `SELECT id FROM employees WHERE user_id = profile.user_id AND salon_id = profile.salon_id AND deleted_at IS NULL` e sobrescrever o filtro `employee_id` com esse UUID (ignorando o query param).
- **Rationale**: Um profissional nunca deve ver agendamentos de outros — isolamento de dados por papel. O vínculo é `employees.user_id = profile.user_id` (adicionado em migration 022).
- **Alternatives considered**: RLS no banco para filtrar — mais complexo; a lógica no handler é mais transparente e testável.

## Decision 8: Filtro por `date` — fuso América/São Paulo

- **Decision**: Converter `date` (YYYY-MM-DD) para bounds UTC usando o fuso `America/Sao_Paulo` (mesmo padrão do `today/route.ts`): `start_time >= {date}T00:00:00-03:00` e `start_time < {date+1}T00:00:00-03:00`.
- **Rationale**: O `today/route.ts` já faz exatamente isso com `getSpDayBoundsUTC()`. Reutilizar a mesma função (ou extraí-la para um utilitário compartilhado).
- **Alternatives considered**: Filtrar por `start_time::date = date` em UTC — incorreto para salões em SP, perderia agendamentos das 21h-24h SP (que são no dia seguinte em UTC).

## Decision 9: Hook `useAppointments` e tipos

- **Decision**: Criar `features/appointments/hooks/use-appointments.ts` e tipos `AppointmentsListFilters`, `AppointmentsListResponse`, `AppointmentWithNotes` em `features/appointments/types.ts`. `queryKey: ["appointments", "list", filters]`, `staleTime: 30_000`.
- **Rationale**: Padrão de `useEmployees` com adaptação para appointments. Invalidar `["appointments"]` no `onSuccess` de mutações futuras (create/update).
- **Alternatives considered**: Nenhum.

## Decision 10: UI — componente `appointments-list.tsx`

- **Decision**: Criar `features/appointments/components/appointments-list.tsx` seguindo o padrão de `employees-list.tsx` / `customers-list.tsx`. Filtros inline: seletor de data, filtro de status. Lumy Design System: Plum-600 para ações, Cream para fundo, Inter.
- **Rationale**: Feature é classificada como CRÍTICA — precisa de UI completa. O diretório `features/appointments/components/` já existe (tem componente `today`).
- **Alternatives considered**: Nenhum.
