# Data Model: Cancelar Agendamento

**Feature**: 028-cancel-appointment | **Date**: 2026-04-22

## Entidades Afetadas

### Appointment (`public.appointments`)

| Campo | Tipo | Papel nesta função |
|---|---|---|
| `id` | uuid | ID interno para update seguro |
| `public_id` | integer | Identificador público usado no `:id` da rota |
| `salon_id` | uuid | Isolamento multi-tenant |
| `employee_id` | uuid | Restrição de cancelamento para `professional` |
| `status` | text | Estado atual e novo estado (`Cancelado`) |
| `updated_at` | timestamptz | Timestamp de atualização retornado na response |
| `deleted_at` | timestamptz nullable | Soft delete (`NULL` para elegível) |

## Mudanças de Schema

- Nenhuma migration adicional necessária.
- A feature depende de `appointments.public_id` já disponível no schema atual.

## Regras de Estado

- Permitido: qualquer estado atual (`Pendente`, `Confirmado`, `Finalizado`, `Cancelado`) pode resultar em `Cancelado`.
- Idempotência: se já estiver `Cancelado`, retorna `200` mantendo o mesmo estado.

## Regras de Acesso

- `admin`/`receptionist`: qualquer agendamento do próprio salão.
- `professional`: apenas agendamentos em que `appointments.employee_id` corresponde ao employee vinculado ao usuário autenticado.

## Modelo de Resposta

```ts
interface CancelAppointmentResponse {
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
- `500 internal_error` (falha inesperada)
