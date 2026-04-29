# Research: Buscar Disponibilidade (029)

## Decisão 1: Identificação do salão e autenticação

**Decision**: JWT obrigatório; `salon_id` extraído do perfil do usuário autenticado  
**Rationale**: Confirmado na clarificação. Sem autenticação → 401. Isso garante isolamento multi-tenant sem expor `salon_id` como param público.  
**Alternatives considered**: Rota pública com `salon_id` param — rejeitado; violaria o princípio de multi-tenancy da constitution.

---

## Decisão 2: Identificador do funcionário nos query params

**Decision**: `employee_id` nos query params é o `public_id` integer da tabela `employees`  
**Rationale**: Mesmo padrão usado em todos os handlers de appointments e listagem de employees. O handler converte para UUID interno via `SELECT id FROM employees WHERE public_id = $1 AND salon_id = $1`.  
**Alternatives considered**: UUID interno — não é exposto nas respostas da API; inconsistente com o restante.

---

## Decisão 3: Algoritmo de geração de slots

**Decision**: Slots candidatos gerados a cada 15 minutos, com `current = 09:00 SP`, até `18:00 SP`; slot incluído apenas se `slot_end <= 18:00` e não há sobreposição com agendamentos ativos  
**Rationale**: Granularidade de 15min é padrão de mercado para sistemas de agendamento; permite iniciar às 09:00, 09:15, 09:30 etc. Slot descartado se `slot_end > 18:00` (truncamento no final do dia).  
**Alternatives considered**: Granularidade de 30min — menos preciso; granularidade de 1min — excessivo e caro computacionalmente.

**Overlap condition** (mesma lógica do handler 023):
```
slot_start < existing.end_time AND slot_end > existing.start_time
```

---

## Decisão 4: Conversão de fuso horário para o algoritmo

**Decision**: Construir `dayStart = new Date("YYYY-MMT09:00:00-03:00")` e `dayEnd = new Date("YYYY-MMT18:00:00-03:00")` usando o date param; gerar slots como objetos `Date` em memória; serializar para ISO UTC no output  
**Rationale**: Mesmo padrão de `getDateBoundsUTC()` e `getSpDayBoundsUTC()` já usados nos handlers. America/Sao_Paulo = UTC-3 (horário padrão; sem ajuste de DST necessário para fins de MVP).  
**Alternatives considered**: `date-fns-tz` — disponível no projeto mas não necessário para operação simples de offset fixo -03:00.

---

## Decisão 5: Busca dos agendamentos do dia para verificação de conflito

**Decision**: Query Supabase para `appointments` WHERE `employee_id = employeeInternalId AND deleted_at IS NULL AND status != 'Cancelado' AND start_time >= dayStart AND start_time < dayEnd`; retorna array `[{start_time, end_time}]` ordenado por `start_time ASC`  
**Rationale**: Filtrar pelo dia evita buscar toda a história do funcionário; usar `start_time` para filtro de dia (mesmo padrão dos outros handlers). Status `Cancelado` não bloqueia slots.  
**Alternatives considered**: Filtrar por `end_time` também — desnecessário; `start_time >= dayStart` já cobre o dia inteiro se buscarmos até `dayEnd`.

---

## Decisão 6: Arquivo do handler

**Decision**: Criar `app/api/availability/route.ts` com `export async function GET`  
**Rationale**: Rota distinta `/api/availability` (não aninhada em `/api/appointments`). Sem param dinâmico — apenas query params.  
**Alternatives considered**: Dentro de `/api/appointments/availability` — desnecessariamente aninhado; `/api/availability` é mais limpo e direto.

---

## Decisão 7: Hook React Query

**Decision**: `useAvailability(filters)` com `useQuery`, `queryKey: ["availability", filters]`, `staleTime: 0` (sem cache — disponibilidade muda a cada agendamento)  
**Rationale**: `staleTime: 0` garante que o componente de agendamento sempre veja slots frescos. Cache de 30s (padrão de outros hooks) seria problemático se outro usuário agendou no meio tempo.  
**Alternatives considered**: `staleTime: 30_000` — risco de exibir slot já ocupado para o usuário.

---

## Decisão 8: Tipos TypeScript

**Decision**: Adicionar `AvailabilitySlot`, `AvailabilityResponse` e `AvailabilityFilters` em `features/appointments/types.ts`  
**Rationale**: Disponibilidade é parte do módulo de appointments. Manter coesão no mesmo feature slice.  
**Alternatives considered**: Feature slice própria — desnecessário para uma rota simples sem componentes próprios.

---

## Decisão 9: `service_id` nos query params

**Decision**: `service_id` é UUID (`services.id`) — mesmo tipo usado em `appointments.service_id`  
**Rationale**: `services` usa UUID como PK. Consistente com todos os outros endpoints.  
**Alternatives considered**: Integer — `services` não tem `public_id`.
