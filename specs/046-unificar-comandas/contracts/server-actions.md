# Contracts: Server Actions — Comandas

Todas as mutações usam Server Actions (Constitution §I). Validação com Zod em todas as entradas.

---

## `getComandasBoard`

Localização: `features/comandas/actions/get-comandas-board.ts`

```typescript
// Input
const GetComandasBoardSchema = z.object({
  startDate: z.string().datetime(),   // ISO UTC
  endDate: z.string().datetime(),     // ISO UTC
})

// Output
type GetComandasBoardResult =
  | { success: true; data: ComandasBoard }
  | { success: false; error: string }
```

- Lê `salon_id` e `profile.role` da sessão autenticada
- Aplica filtro `employee_id` automaticamente para role `professional`
- Chama RPC `get_comandas_board` no Supabase
- Não expõe `service_role` key

---

## `createComanda`

Localização: `features/comandas/actions/create-comanda.ts`

```typescript
// Input
const CreateComandaSchema = z.object({
  customerId: z.string().uuid(),
  serviceIds: z.array(z.string().uuid()).min(1),
  employeeId: z.string().uuid(),
  scheduledTime: z.string().datetime().optional(),
  appointmentId: z.string().uuid().optional(),  // preenchido pelo fluxo da Agenda
})

// Output
type CreateComandaResult =
  | { success: true; data: { id: string; publicId: number; cmdNumber: string } }
  | { success: false; error: string }
```

- Cria `cashier_ticket` com status `em_aberto`
- Cria `cashier_ticket_items` para cada serviço
- Se `appointmentId` fornecido, vincula via `cashier_tickets.appointment_id`
- `total_amount` calculado no banco (soma dos itens)

---

## `updateComandaStatus`

Localização: `features/comandas/actions/update-comanda-status.ts`

```typescript
// Input
const UpdateComandaStatusSchema = z.object({
  comandaId: z.string().uuid(),
  status: z.enum(['em_aberto', 'em_atendimento', 'finalizada']),
})

// Output
type UpdateComandaStatusResult =
  | { success: true; data: { id: string; status: ComandaStatus } }
  | { success: false; error: string }
```

- Valida transição: `em_aberto → em_atendimento → finalizada`
- Bloqueia reversão de `finalizada`
- Permite reversão `em_atendimento → em_aberto`
- Ao mover para `finalizada`: **não** fecha automaticamente — retorna flag `requiresPayment: true` para o cliente abrir o modal de pagamento

---

## `updateComanda`

Localização: `features/comandas/actions/update-comanda.ts`

```typescript
// Input
const UpdateComandaSchema = z.object({
  comandaId: z.string().uuid(),
  customerId: z.string().uuid().optional(),
  serviceIds: z.array(z.string().uuid()).min(1).optional(),
  employeeId: z.string().uuid().optional(),
})

// Output
type UpdateComandaResult =
  | { success: true; data: ComandaCard }
  | { success: false; error: string }
```

- Bloqueado para comandas com status `finalizada` (retorna erro)
- Atualiza `cashier_ticket_items` (remove todos e reinserere quando `serviceIds` for fornecido)

---

## `createComandaFromAppointment`

Localização: `features/comandas/actions/create-comanda-from-appointment.ts`

```typescript
// Input
const CreateFromAppointmentSchema = z.object({
  appointmentId: z.string().uuid(),
})

// Output
type CreateFromAppointmentResult =
  | { success: true; data: { id: string; publicId: number; cmdNumber: string } }
  | { success: false; error: string; existingComandaId?: string }
```

- Lê agendamento para preencher `customer_id`, `service_id`, `employee_id`, `start_time`
- Verifica duplicidade: se já existe comanda ativa para o `appointment_id`, retorna `error` com `existingComandaId`
- Agendamentos com status `Cancelado` ou `Finalizado` retornam erro `APPOINTMENT_NOT_ELIGIBLE`
