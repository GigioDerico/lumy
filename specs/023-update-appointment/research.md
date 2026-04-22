# Research: Atualizar Agendamento (023)

## Decisão 1: Identificador do agendamento na rota

**Decision**: UUID string (`id` da tabela `appointments`)  
**Rationale**: A tabela `appointments` usa `id uuid` como PK (criada na migration 006). Diferente de `employees` que tem `public_id` integer, agendamentos são referenciados por UUID em toda a codebase.  
**Alternatives considered**: public_id integer — não existe na tabela; `employees` é a única tabela com esse padrão.

---

## Decisão 2: Identificador de employee no body

**Decision**: `employee_id` no body é o **UUID interno** da tabela `employees` (campo `id`), NÃO o `public_id`  
**Rationale**: O campo `appointments.employee_id` armazena `employees.id` (UUID), não `employees.public_id`. A listagem (022) converte `public_id` → `employee.id` na resposta, mas o UPDATE precisa do UUID interno para o `.eq("employee_id", ...)`. O body de criação de agendamentos também deve usar UUID — confirmar no handler de criação (025).  
**Alternatives considered**: `public_id` integer — exigiria lookup adicional para converter para UUID antes do update; introduz roundtrip desnecessário.

> ⚠️ **Nota**: A spec original menciona `employee_id: 4` (integer) no exemplo de request. Dado que `appointments.employee_id` é UUID, o handler deve receber UUID. O frontend deve adaptar.

---

## Decisão 3: Recálculo de `end_time`

**Decision**: Buscar `services.duration_minutes` via `appointments.service_id` e recalcular `end_time = start_time + duration_minutes`  
**Rationale**: `end_time` é derivado de `start_time` + duração do serviço. Ao mudar `start_time` (ou `employee_id`, que pode mudar o serviço via reagendamento), `end_time` deve ser recalculado. O serviço não muda — `service_id` é fixo — então basta buscar `duration_minutes` do agendamento atual.  
**Alternatives considered**: Aceitar `end_time` no body — proibido pela spec; cliente não deve calcular duração.

---

## Decisão 4: Detecção de conflito de horário

**Decision**: Query Supabase direta com overlap `[start_time, end_time)` do funcionário alvo  
**Rationale**: Verificar `start_time < novo_end_time AND end_time > novo_start_time` para todos os agendamentos ativos do funcionário, excluindo o próprio agendamento (`neq("id", appointmentId)`). Status `Cancelado` é excluído da verificação (não bloqueia agenda).  
**Alternatives considered**: RPC SQL — desnecessário para esta lógica simples; query builder é suficiente.

```
Overlap condition:
  existing.start_time < new_end_time
  AND existing.end_time > new_start_time
  AND existing.id != appointmentId
  AND existing.employee_id = targetEmployeeId
  AND existing.deleted_at IS NULL
  AND existing.status != 'Cancelado'
```

---

## Decisão 5: Migration 030 — `updated_at` em `appointments`

**Decision**: Criar `030_appointments_add_updated_at.sql` com `ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()` + trigger `set_updated_at`  
**Rationale**: Coluna não existe na tabela `appointments` (migration 006). Padrão idêntico à migration 027 para `employees`. A função `public.set_updated_at()` já existe no banco.  
**Alternatives considered**: Calcular `updated_at` na aplicação — proibido; deve ser gerenciado pelo banco via trigger.

---

## Decisão 6: Restrição do profissional

**Decision**: Verificar `role === "professional"` e rejeitar qualquer body com `start_time` ou `employee_id` com 403 antes de executar qualquer query  
**Rationale**: Mesmo padrão de segurança do 022 — filtro aplicado no servidor, sem depender do frontend. O profissional só pode atualizar `status` e `notes` de seus próprios agendamentos.  
**Alternatives considered**: Filtrar silenciosamente os campos proibidos — rejeitado; deve ser explícito para o cliente saber que a operação foi bloqueada.

---

## Decisão 7: Verificação de agendamento "não editável"

**Decision**: Rejeitar `start_time` ou `employee_id` em agendamentos `Cancelado` ou `Finalizado` com 422 (`appointment_not_editable`)  
**Rationale**: Agendamentos finalizados ou cancelados não podem ser remarcados; apenas `status` e `notes` são editáveis nesses casos.  
**Alternatives considered**: Permitir edição de qualquer campo — rejeitado; violaria integridade do histórico de atendimentos.

---

## Decisão 8: Padrão do handler (arquivo)

**Decision**: Adicionar `export async function PUT` em `app/api/appointments/[id]/route.ts`  
**Rationale**: Next.js App Router coloca handlers de recurso específico em `[id]/route.ts`. O GET de detalhe (025) estará no mesmo arquivo; PUT é adicionado ao mesmo arquivo.  
**Alternatives considered**: Arquivo separado — impossível no App Router; um `route.ts` por diretório.

---

## Decisão 9: Isolamento de salão

**Decision**: Buscar agendamento com `.eq("salon_id", profile.salon_id)` — retorna 404 se não encontrado  
**Rationale**: Não vazar existência de agendamentos de outros salões. Mesmo padrão usado nos handlers de employees.  
**Alternatives considered**: 403 — rejeitado; revela que o recurso existe mas não tem acesso.
