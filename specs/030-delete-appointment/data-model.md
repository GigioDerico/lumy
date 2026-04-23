# Data Model: Deletar Agendamento

**Feature**: 030-delete-appointment | **Date**: 2026-04-23

## Entidades Afetadas

### Appointment (`public.appointments`)

| Campo | Tipo | Papel nesta função |
|---|---|---|
| `id` | uuid | Identificador do agendamento alvo no endpoint |
| `salon_id` | uuid | Escopo de tenant para autorização de deleção |
| `deleted_at` | timestamptz nullable | Marcador de soft delete atualizado na operação |
| `updated_at` | timestamptz | Atualizado por trigger padrão quando houver update |

## Mudanças de Schema

- Nenhuma migration adicional necessária.
- A função reutiliza o campo `deleted_at` já existente em `appointments`.

## Regras de Estado

- Pré-condição de deleção: `deleted_at IS NULL`.
- Transição: `deleted_at: NULL -> NOW()` no agendamento elegível.
- Após soft delete, o registro deixa de aparecer nas listagens ativas do módulo.

## Regras de Acesso

- Apenas `admin` pode executar deleção.
- O agendamento deve pertencer ao `salon_id` do usuário autenticado.

## Modelo de Resposta

```ts
interface DeleteAppointmentResponse {
  message: "Agendamento deletado com sucesso";
}
```

## Erros de Contrato

- `400 validation_error` (id inválido)
- `401 unauthorized` (sem sessão/perfil ativo)
- `403 forbidden` (role não permitido)
- `404 not_found` (agendamento inexistente, já deletado ou fora do salão)
- `500 internal_error` (falha inesperada)
