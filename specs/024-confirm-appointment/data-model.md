# Data Model: Confirmar Agendamento

**Feature**: 024-confirm-appointment | **Date**: 2026-04-22

## Entidades Afetadas

### Appointment (`public.appointments`)

| Campo | Tipo | Papel nesta função |
|---|---|---|
| `id` | uuid | ID interno para relacionamento |
| `public_id` | integer | Identificador público usado no `:id` da rota |
| `salon_id` | uuid | Isolamento multi-tenant |
| `employee_id` | uuid | Restrição de confirmação para `professional` |
| `status` | text | Estado atual e novo estado (`Confirmado`) |
| `updated_at` | timestamptz | Timestamp de atualização retornado na response |
| `deleted_at` | timestamptz nullable | Soft delete (`NULL` para elegível) |

## Mudanças de Schema

### Migration 031

Arquivo: `supabase/migrations/031_appointments_add_public_id.sql`

- Adiciona `public_id integer GENERATED ALWAYS AS IDENTITY` em `appointments`
- Cria índice único `appointments_public_id_idx`

## Regras de Estado

- Bloqueado: `Confirmado`, `Finalizado` -> `422 invalid_status_transition`
- Permitido: `Pendente`, `Cancelado` -> atualiza para `Confirmado`

## Regras de Acesso

- `admin`/`receptionist`: qualquer agendamento do próprio salão
- `professional`: apenas agendamentos em que `appointments.employee_id` corresponde ao employee vinculado ao usuário autenticado

## Modelo de Resposta

```ts
interface ConfirmAppointmentResponse {
  id: number;
  status: "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";
  updated_at: string; // ISO UTC
}
```

## Erros de Contrato

- `400 validation_error` (id inválido)
- `401 unauthorized` (sem sessão/perfil ativo)
- `403 forbidden` (role não permitido ou profissional fora do próprio agendamento)
- `404 not_found` (agendamento inexistente/deletado/outro salão)
- `422 invalid_status_transition` (status atual confirmado/finalizado)
- `500 internal_error` (falha inesperada)
