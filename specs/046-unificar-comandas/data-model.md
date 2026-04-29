# Data Model: Unificação da Tela de Comandas

## Entidade principal: `cashier_tickets` (Comanda)

Tabela existente — **nenhuma alteração de schema necessária** para o MVP kanban.

```sql
-- cashier_tickets (estado atual relevante)
id               uuid PRIMARY KEY DEFAULT gen_random_uuid()
salon_id         uuid NOT NULL REFERENCES salons(id)         -- RLS anchor
appointment_id   uuid REFERENCES appointments(id)            -- nullable: comanda manual = NULL
customer_id      uuid REFERENCES customers(id)
public_id        integer                                      -- CMD-XXXX (gerado por trigger)
status           text NOT NULL DEFAULT 'em_aberto'
                 CHECK (status IN (
                   'em_aberto',
                   'em_atendimento',
                   'aguardando_pagamento',
                   'finalizada',
                   'cancelada'
                 ))
open_time        timestamptz NOT NULL DEFAULT now()          -- âncora do filtro de período
closed_at        timestamptz                                  -- preenchido ao fechar
deleted_at       timestamptz                                  -- soft delete
```

## Entidade relacionada: `cashier_ticket_items` (Itens da Comanda)

```sql
-- cashier_ticket_items (existente, sem alterações)
id              uuid PRIMARY KEY
cashier_ticket_id uuid NOT NULL REFERENCES cashier_tickets(id)
service_id      uuid NOT NULL REFERENCES services(id)
employee_id     uuid REFERENCES employees(id)
price           integer NOT NULL  -- em centavos (Constitution §III)
quantity        integer NOT NULL DEFAULT 1
created_at      timestamptz NOT NULL DEFAULT now()
```

## Entidade relacionada: `appointments` (Agendamento)

```sql
-- appointments (existente — campo relevante para botão "Criar Comanda")
id          uuid PRIMARY KEY
salon_id    uuid NOT NULL
customer_id uuid NOT NULL
service_id  uuid NOT NULL  -- ou integer public_id
employee_id uuid NOT NULL  -- ou integer public_id
status      text CHECK (status IN ('Confirmado', 'Pendente', 'Finalizado', 'Cancelado'))
start_time  timestamptz NOT NULL
-- cashier_tickets.appointment_id aponta para este id
```

## Nova função Supabase: `get_comandas_board`

Migration: `048_create_get_comandas_board_fn.sql`

```sql
-- Assinatura da função
CREATE OR REPLACE FUNCTION public.get_comandas_board(
  p_salon_id    uuid,
  p_start_date  timestamptz,
  p_end_date    timestamptz,
  p_employee_id uuid DEFAULT NULL  -- NULL = todos os profissionais
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
AS $$
-- Retorna:
-- {
--   kpis: {
--     abertas: integer,
--     em_atendimento: integer,
--     fechadas: integer,
--     faturamento: integer,        -- em centavos
--     faturamento_anterior: integer -- mesmo período anterior, para variação
--   },
--   board: {
--     abertas: ComandaCard[],
--     em_atendimento: ComandaCard[],
--     fechadas: ComandaCard[]
--   }
-- }
$$;
```

### Tipo `ComandaCard` (retornado pela função)

```typescript
interface ComandaCard {
  id: string                    // uuid
  public_id: number             // base para CMD-XXXX
  customer_id: string | null
  customer_name: string | null
  appointment_id: string | null
  scheduled_time: string | null // ISO 8601 UTC (start_time do agendamento)
  open_time: string             // ISO 8601 UTC (criação da comanda)
  status: ComandaKanbanStatus
  services: string[]            // nomes dos serviços
  professional_name: string | null
  total_amount: integer         // em centavos
}

type ComandaKanbanStatus = 'em_aberto' | 'em_atendimento' | 'finalizada'
```

## Transições de status válidas

```
em_aberto ──→ em_atendimento ──→ aguardando_pagamento ──→ finalizada
    │                                                           │
    └──────────────────────────────────────────────────────→ cancelada
```

Para o kanban (3 colunas visíveis):

```
Aberta ──→ Em Atendimento ──→ Fechada
  ↑               ↓
  └───────────────┘  (reversão permitida enquanto não finalizada)
```

- Mover para "Fechada" no kanban aciona o fluxo de pagamento (modal de fechamento existente)
- Reversão de "Fechada" para "Em Atendimento" é bloqueada pela UI (status `finalizada` é somente leitura)

## Tipo TypeScript para feature `comandas`

```typescript
// features/comandas/types.ts

export type ComandaStatus = 'em_aberto' | 'em_atendimento' | 'finalizada' | 'cancelada'

export interface ComandaCard {
  id: string
  publicId: number              // public_id do banco
  cmdNumber: string             // `CMD-${publicId.toString().padStart(4, '0')}`
  customerId: string | null
  customerName: string | null
  appointmentId: string | null
  scheduledTime: string | null  // ISO UTC
  openTime: string              // ISO UTC
  status: ComandaStatus
  services: string[]
  professionalName: string | null
  totalAmount: number           // em centavos
}

export interface ComandasKpis {
  abertas: number
  emAtendimento: number
  fechadas: number
  faturamento: number           // em centavos
  faturamentoAnterior: number   // em centavos (período equivalente anterior)
}

export interface ComandasBoard {
  kpis: ComandasKpis
  board: {
    abertas: ComandaCard[]
    emAtendimento: ComandaCard[]
    fechadas: ComandaCard[]
  }
}

export interface ComandasPeriod {
  start: Date
  end: Date
  label: 'hoje' | 'semana' | 'semana_anterior' | 'custom'
}

export interface CreateComandaPayload {
  customerId: string
  serviceIds: string[]
  employeeId: string
  scheduledTime?: string        // ISO UTC, opcional para walk-in
}

export interface UpdateComandaStatusPayload {
  comandaId: string
  status: ComandaStatus
}

export interface UpdateComandaPayload {
  customerId?: string
  serviceIds?: string[]
  employeeId?: string
}
```

## RLS — sem alterações necessárias

A política existente em `cashier_tickets` já isola por `salon_id`. O filtro de `employee_id` para profissionais é aplicado no Server Action (não em RLS), porque o campo de referência é o `employee_id` dos itens, não da comanda em si.
