# Research: Listar Serviços do Dia (034)

## Decisão 1: Rota dinâmica `[id]` vs query param

**Decision**: Rota dinâmica `app/api/staff/[id]/services-today/route.ts`.

**Rationale**: A spec define `GET /api/staff/:id/services-today` — rota RESTful com ID de recurso no path. O projeto já usa rotas dinâmicas (ex.: `app/api/appointments/[id]/route.ts`). Manter o padrão.

**Alternatives considered**: Query param `?employee_id=3` — rejeitado; inconsistente com a spec e o padrão RESTful existente.

---

## Decisão 2: Determinação de "hoje" no fuso SP

**Decision**: Calcular `dayStart` e `dayEnd` em UTC usando offset fixo `-03:00` (America/Sao_Paulo sem DST):
```
date = hoje em SP (formato YYYY-MM-DD)
dayStart = new Date(`${date}T00:00:00-03:00`)
dayEnd = dayStart + 24h
```

**Rationale**: Mesmo padrão adotado nos endpoints de agendamentos (`getDateBoundsUTC` e `buildDayBounds`). Brazil não usa horário de verão desde 2019, portanto offset fixo `-03:00` é correto e seguro.

**Alternatives considered**: `date-fns-tz` com `zonedTimeToUtc` — rejeitado; adiciona dependência desnecessária quando o offset é fixo.

---

## Decisão 3: Query com Supabase client (JOINs encadeados)

**Decision**: Usar Supabase JS `.select()` com sintaxe de related tables para os JOINs `services`, `cashier_tickets` e `customers`.

**Rationale**: O Supabase JS client suporta `select("..., services!service_id(name), cashier_tickets!cashier_ticket_id(customer_id, customers!customer_id(name))")` para JOINs aninhados. Evita SQL raw e mantém type safety.

**Alternatives considered**: Postgres RPC com SQL raw — rejeitado; o volume de dados é pequeno e o Supabase JS já suporta os JOINs necessários.

---

## Decisão 4: Controle de acesso para profissional

**Decision**: Após encontrar o employee pelo `public_id`, verificar `employee.user_id === user.id` para o papel `professional`. Admin e receptionist passam sem essa verificação.

**Rationale**: FR-005 é explícito: profissionais veem apenas os próprios serviços. A verificação é feita após o lookup do employee (que já valida `salon_id`), então não há risco de cross-tenant.

**Alternatives considered**: Forçar que profissional só acesse seu próprio `public_id` via lookup reverso — equivalente e igualmente seguro, mas menos expressivo como validação de acesso.

---

## Decisão 5: Localização dos tipos e hook

**Decision**: Tipos em `features/commands/types.ts`; hook em `features/commands/hooks/`; exports via `features/commands/index.ts`.

**Rationale**: A spec classifica esta feature no módulo "Mobile/Commands" — mesmo módulo das features 031 (Lançar Serviço) e 033. Centralizar no mesmo feature module mantém coesão e evita criação desnecessária de um novo feature.

**Alternatives considered**: `features/employees/` — rejeitado; esta feature é sobre lançamentos de comanda, não sobre gestão de funcionários.
