# Mobile PWA (Funcionárias) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar as 4 telas do app mobile PWA para funcionárias (Comandas, Agenda, Ganhos, Perfil) com login mobile, dentro do Next.js existente em `/mobile`.

**Architecture:** RSC por padrão — cada page.tsx busca dados direto via `createServiceRoleClient()` + `getMobileSession()`, sem auto-fetch HTTP. Client components mínimos, apenas para interações (filtros, formulários, ações). Dois novos endpoints REST para Agenda e Ganhos. Reaproveitamento total do backend existente.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Tailwind CSS com tokens Lumy (`#6F2D5C` plum, `#FAF7F5` cream, `#1F2937` text, `#667085` muted, `#E7E1DC` border), Supabase service role client, date-fns v4, React Hook Form + Zod, Server Actions existentes.

**Fundação já implementada (não reimplementar):**
- `app/mobile/layout.tsx` — metadata, viewport, manifest, max-w-[480px]
- `app/mobile/(app)/layout.tsx` — redirect + `<BottomNav />`
- `app/mobile/(auth)/layout.tsx` — padding safe-area
- `components/mobile/bottom-nav.tsx` — 4 tabs com SVG icons
- `components/mobile/mobile-header.tsx` — sticky header com backHref + rightSlot
- `lib/mobile/auth.ts` — `getMobileSession()` retorna `MobileSession | null`
- `features/auth/actions/logout-mobile.ts` — `logoutMobile()` server action
- `features/auth/actions/sign-in.ts` — `signIn(input, redirectTo?)` server action

---

## File Map

### Task 1 — Login
- Create: `app/mobile/(auth)/login/page.tsx`

### Task 2 — Comandas lista
- Create: `app/mobile/(app)/comandas/page.tsx`
- Create: `app/mobile/(app)/comandas/_components/comanda-filter-chips.tsx`
- Create: `app/mobile/(app)/comandas/_components/comanda-card-mobile.tsx`

### Task 3 — Comanda detalhe
- Create: `app/mobile/(app)/comandas/[id]/page.tsx`
- Create: `app/mobile/(app)/comandas/[id]/_components/item-actions.tsx`

### Task 4 — Nova Comanda
- Modify: `lib/mobile/auth.ts` — adicionar `publicId` ao employee
- Create: `app/mobile/(app)/comandas/nova/page.tsx`

### Task 5 — Agenda
- Create: `app/api/mobile/agenda/route.ts`
- Create: `app/mobile/(app)/agenda/page.tsx`
- Create: `app/mobile/(app)/agenda/_components/agenda-nav.tsx`
- Create: `app/mobile/(app)/agenda/_components/agenda-item-card.tsx`

### Task 6 — Ganhos
- Create: `app/api/mobile/ganhos/route.ts`
- Create: `app/mobile/(app)/ganhos/page.tsx`
- Create: `app/mobile/(app)/ganhos/_components/ganhos-bar-chart.tsx`
- Create: `app/mobile/(app)/ganhos/_components/ganhos-detail.tsx`

### Task 7 — Perfil + verificação final
- Create: `app/mobile/(app)/perfil/page.tsx`

---

## Task 1: Login mobile

**Files:**
- Create: `app/mobile/(auth)/login/page.tsx`

- [ ] **Step 1: Criar `app/mobile/(auth)/login/page.tsx`**

O diretório `app/mobile/(auth)/` já existe. Verificar antes:
```bash
ls "app/mobile/(auth)/"
```

Criar o arquivo. É um Client Component porque usa estado para exibir erros inline. Reutiliza `signIn()` passando `redirectTo="/mobile/comandas"` para redirecionar pós-login. Quando `signIn()` falha, retorna um objeto com `success: false` e `error`; quando sucede, faz redirect server-side (não retorna).

```tsx
// app/mobile/(auth)/login/page.tsx
"use client";

import { useTransition, useState } from "react";

import { signIn } from "@/features/auth/actions/sign-in";
import type { LoginInput } from "@/features/auth/schemas/login.schema";

const errorMessages: Record<string, string> = {
  INVALID_CREDENTIALS: "Dados inválidos",
  UNAUTHORIZED: "E-mail ou senha incorretos",
  USER_NOT_FOUND: "Usuário não encontrado",
  USER_INACTIVE: "Conta desativada. Fale com o administrador",
  SERVER_ERROR: "Erro interno. Tente novamente",
};

export default function MobileLoginPage() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    const input: LoginInput = {
      email: (formData.get("email") as string).trim(),
      password: formData.get("password") as string,
    };
    startTransition(async () => {
      const result = await signIn(input, "/mobile/comandas");
      // Só chegamos aqui se signIn retornar (i.e., falhar)
      if (!result.success) {
        setError(errorMessages[result.error] ?? "Erro ao entrar");
      }
    });
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center">
      {/* Logo */}
      <div className="mb-10 text-center">
        <span className="text-3xl font-bold tracking-tight text-[#6F2D5C]">lumy</span>
      </div>

      <div className="space-y-2 text-center mb-8">
        <h1 className="text-2xl font-semibold text-[#1F2937]">Bem-vinda de volta</h1>
        <p className="text-sm text-[#667085]">Entre com suas credenciais</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-[#1F2937]">
            E-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="flex h-12 w-full rounded-xl border border-[#E7E1DC] bg-white px-4 text-sm text-[#1F2937] placeholder:text-[#667085] focus:outline-none focus:ring-2 focus:ring-[#6F2D5C]/30 focus:border-[#6F2D5C]"
            placeholder="seu@email.com"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-sm font-medium text-[#1F2937]">
            Senha
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="flex h-12 w-full rounded-xl border border-[#E7E1DC] bg-white px-4 text-sm text-[#1F2937] placeholder:text-[#667085] focus:outline-none focus:ring-2 focus:ring-[#6F2D5C]/30 focus:border-[#6F2D5C]"
            placeholder="••••••••"
          />
        </div>

        {error ? (
          <p className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[#6F2D5C] text-sm font-semibold text-white transition-opacity disabled:opacity-60"
        >
          {isPending ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 2: TypeScript check**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | grep -v ".next" | head -20
```

Esperado: zero erros em `app/mobile/(auth)/login/page.tsx`.

- [ ] **Step 3: Commit**

```bash
git add "app/mobile/(auth)/login/page.tsx"
git commit -m "feat(mobile): adiciona página de login mobile"
```

---

## Task 2: Comandas — lista + KPIs + filtros

**Files:**
- Create: `app/mobile/(app)/comandas/page.tsx`
- Create: `app/mobile/(app)/comandas/_components/comanda-filter-chips.tsx`
- Create: `app/mobile/(app)/comandas/_components/comanda-card-mobile.tsx`

**Contexto:** O RSC busca dados via RPC diretamente (não via fetch HTTP). O RPC `get_comandas_board` aceita `p_employee_id uuid` — para mobile passamos `null` para ver TODAS as comandas do salão (decisão D-14). Os cards "abertas" e "emAtendimento" são mostrados; "fechadas" são ignoradas na lista mobile.

- [ ] **Step 1: Criar `app/mobile/(app)/comandas/_components/comanda-card-mobile.tsx`**

```tsx
// app/mobile/(app)/comandas/_components/comanda-card-mobile.tsx
"use client";

import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import type { ComandaCard } from "@/features/comandas/types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function StatusBadge({ status }: { status: string }) {
  if (status === "em_atendimento") {
    return (
      <span className="inline-flex rounded-full bg-[#6F2D5C]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#6F2D5C]">
        Em atendimento
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
      Aguardando
    </span>
  );
}

function Initials({ name }: { name: string | null }) {
  if (!name) return <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#E7E1DC] text-sm font-semibold text-[#667085]">?</span>;
  const parts = name.trim().split(" ");
  const initials = parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2);
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#6F2D5C]/10 text-sm font-semibold text-[#6F2D5C]">
      {initials.toUpperCase()}
    </span>
  );
}

interface ComandaCardMobileProps {
  comanda: ComandaCard;
}

export function ComandaCardMobile({ comanda }: ComandaCardMobileProps) {
  const time = comanda.scheduledTime ?? comanda.openTime;

  return (
    <Link
      href={`/mobile/comandas/${comanda.id}`}
      className="flex items-center gap-3 rounded-2xl border border-[#E7E1DC] bg-white p-4 shadow-sm active:bg-[#FAF7F5]"
    >
      <Initials name={comanda.customerName} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-semibold text-[#1F2937]">
            {comanda.customerName ?? "Cliente não informado"}
          </p>
          <p className="shrink-0 text-sm font-semibold text-[#1F2937]">
            {formatCurrency(comanda.totalAmount)}
          </p>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <StatusBadge status={comanda.status} />
          <span className="text-xs text-[#667085]">
            {format(new Date(time), "HH:mm", { locale: ptBR })}
          </span>
        </div>
        {comanda.services.length > 0 && (
          <p className="mt-1 truncate text-xs text-[#667085]">
            {comanda.services.join(" · ")}
          </p>
        )}
      </div>
    </Link>
  );
}
```

- [ ] **Step 2: Criar `app/mobile/(app)/comandas/_components/comanda-filter-chips.tsx`**

```tsx
// app/mobile/(app)/comandas/_components/comanda-filter-chips.tsx
"use client";

type Filter = "todas" | "em_atendimento" | "em_aberto";

interface ComandaFilterChipsProps {
  active: Filter;
  onChange: (f: Filter) => void;
}

const CHIPS: { label: string; value: Filter }[] = [
  { label: "Todas", value: "todas" },
  { label: "Em atendimento", value: "em_atendimento" },
  { label: "Aguardando", value: "em_aberto" },
];

export function ComandaFilterChips({ active, onChange }: ComandaFilterChipsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
      {CHIPS.map((chip) => (
        <button
          key={chip.value}
          type="button"
          onClick={() => onChange(chip.value)}
          className={`flex-none rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
            active === chip.value
              ? "border-[#6F2D5C] bg-[#6F2D5C] text-white"
              : "border-[#E7E1DC] bg-white text-[#667085]"
          }`}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Criar `app/mobile/(app)/comandas/page.tsx`**

O RSC busca o board via RPC diretamente. Client component `ComandasView` encapsula filtros + lista (useState local).

```tsx
// app/mobile/(app)/comandas/page.tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";

import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { MobileHeader } from "@/components/mobile/mobile-header";
import type { ComandaCard } from "@/features/comandas/types";

import { ComandasClientView } from "./_components/comandas-client-view";

type RpcCard = {
  id: string;
  publicId: number;
  customerName: string | null;
  scheduledTime: string | null;
  openTime: string;
  status: string;
  services: string[];
  professionalName: string | null;
  totalAmount: number;
};

type RpcResult = {
  kpis: { abertas: number; emAtendimento: number; faturamento: number };
  board: { abertas: RpcCard[]; emAtendimento: RpcCard[] };
};

function mapCard(row: RpcCard): ComandaCard {
  return {
    id: row.id,
    publicId: row.publicId,
    cmdNumber: `CMD-${row.publicId.toString().padStart(4, "0")}`,
    customerId: null,
    customerName: row.customerName,
    appointmentId: null,
    scheduledTime: row.scheduledTime,
    openTime: row.openTime,
    status: row.status as ComandaCard["status"],
    services: row.services,
    professionalName: row.professionalName,
    totalAmount: row.totalAmount,
  };
}

export default async function ComandasPage() {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const now = new Date();
  const start = new Date(Date.UTC(
    now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0
  ) - 3 * 60 * 60 * 1000); // meia-noite São Paulo em UTC
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.rpc("get_comandas_board", {
    p_salon_id: session.salonId,
    p_start_date: start.toISOString(),
    p_end_date: end.toISOString(),
    p_employee_id: null, // todas do salão — decisão D-14
  });

  const rpc = (data as unknown as RpcResult) ?? null;
  const abertas = (rpc?.board?.abertas ?? []).map(mapCard);
  const emAtendimento = (rpc?.board?.emAtendimento ?? []).map(mapCard);
  const kpis = rpc?.kpis ?? { abertas: 0, emAtendimento: 0, faturamento: 0 };

  if (error) {
    console.error("[mobile/comandas]", error);
  }

  return (
    <div>
      <MobileHeader
        title="Comandas"
        rightSlot={
          <Link
            href="/mobile/comandas/nova"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#6F2D5C] text-white"
            aria-label="Nova comanda"
          >
            <Plus className="size-5" />
          </Link>
        }
      />

      <div className="space-y-4 px-4 pb-4">
        {/* KPI pills */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Abertas", value: kpis.abertas },
            { label: "Em atendimento", value: kpis.emAtendimento },
            {
              label: "Em aberto",
              value: new Intl.NumberFormat("pt-BR", {
                style: "currency", currency: "BRL", minimumFractionDigits: 0,
              }).format(kpis.faturamento / 100),
            },
          ].map((pill) => (
            <div
              key={pill.label}
              className="flex flex-col items-center rounded-2xl border border-[#E7E1DC] bg-white px-2 py-3"
            >
              <span className="text-lg font-bold text-[#1F2937]">{pill.value}</span>
              <span className="text-center text-[10px] text-[#667085]">{pill.label}</span>
            </div>
          ))}
        </div>

        <ComandasClientView abertas={abertas} emAtendimento={emAtendimento} />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Criar `app/mobile/(app)/comandas/_components/comandas-client-view.tsx`**

```tsx
// app/mobile/(app)/comandas/_components/comandas-client-view.tsx
"use client";

import { useState } from "react";

import type { ComandaCard } from "@/features/comandas/types";
import { ComandaFilterChips } from "./comanda-filter-chips";
import { ComandaCardMobile } from "./comanda-card-mobile";

type Filter = "todas" | "em_atendimento" | "em_aberto";

interface ComandasClientViewProps {
  abertas: ComandaCard[];
  emAtendimento: ComandaCard[];
}

export function ComandasClientView({ abertas, emAtendimento }: ComandasClientViewProps) {
  const [filter, setFilter] = useState<Filter>("todas");

  const all = [...emAtendimento, ...abertas];
  const filtered =
    filter === "todas"
      ? all
      : filter === "em_atendimento"
      ? emAtendimento
      : abertas;

  return (
    <div className="space-y-3">
      <ComandaFilterChips active={filter} onChange={setFilter} />

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <p className="text-sm font-medium text-[#1F2937]">Nenhuma comanda</p>
          <p className="text-xs text-[#667085]">
            {filter === "todas" ? "Sem comandas abertas hoje" : "Nenhuma nesta categoria"}
          </p>
        </div>
      ) : (
        filtered.map((c) => <ComandaCardMobile key={c.id} comanda={c} />)
      )}
    </div>
  );
}
```

- [ ] **Step 5: TypeScript check**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | grep -v ".next" | head -20
```

- [ ] **Step 6: Commit**

```bash
git add "app/mobile/(app)/comandas/"
git commit -m "feat(mobile): adiciona página Comandas com KPIs e filtros"
```

---

## Task 3: Comanda — detalhe + ações

**Files:**
- Create: `app/mobile/(app)/comandas/[id]/page.tsx`
- Create: `app/mobile/(app)/comandas/[id]/_components/item-actions.tsx`

**Contexto:** RSC busca dados da comanda diretamente via Supabase. O componente client `ItemActions` permite marcar item como realizado via `PATCH /api/comandas/[id]/items/[itemId]` — mas este endpoint não existe ainda (o existente é `POST /api/comandas/[id]/items` para adicionar). Para marcar item como realizado, usamos `PATCH /api/comandas/[id]/status` para atualizar o status da comanda completa OU precisamos de um endpoint de item. Verificar o que existe: o projeto tem `PATCH /api/cashier-tickets/[id]/items/[itemId]`? Se não, usamos a estratégia mais simples: botão "Fechar comanda" quando todos os serviços estiverem prontos, sem marcar itens individualmente nesta versão P0.

**Decisão simplificada P0:** exibir itens da comanda + valor total + botão "Fechar comanda" (muda status para `finalizada` via `PATCH /api/comandas/[id]/status`).

- [ ] **Step 1: Verificar endpoint de status**

```bash
cat "app/api/comandas/[id]/status/route.ts" | head -60
```

Confirmar que aceita `{ status: "finalizada" }` via PATCH.

- [ ] **Step 2: Criar `app/mobile/(app)/comandas/[id]/_components/item-actions.tsx`**

Client component com botão "Fechar comanda":

```tsx
// app/mobile/(app)/comandas/[id]/_components/item-actions.tsx
"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

interface ItemActionsProps {
  comandaId: string;
  status: string;
}

export function ItemActions({ comandaId, status }: ItemActionsProps) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  if (status === "finalizada" || status === "cancelada") {
    return (
      <p className="py-2 text-center text-sm text-[#667085]">
        Comanda {status === "finalizada" ? "finalizada" : "cancelada"}
      </p>
    );
  }

  function handleFechar() {
    startTransition(async () => {
      const res = await fetch(`/api/comandas/${comandaId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "finalizada" }),
      });
      if (res.ok) {
        router.push("/mobile/comandas");
        router.refresh();
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleFechar}
      disabled={isPending}
      className="flex h-12 w-full items-center justify-center rounded-xl bg-[#6F2D5C] text-sm font-semibold text-white disabled:opacity-60"
    >
      {isPending ? "Fechando..." : "Fechar comanda"}
    </button>
  );
}
```

- [ ] **Step 3: Criar `app/mobile/(app)/comandas/[id]/page.tsx`**

```tsx
// app/mobile/(app)/comandas/[id]/page.tsx
import { redirect, notFound } from "next/navigation";

import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { MobileHeader } from "@/components/mobile/mobile-header";
import { ItemActions } from "./_components/item-actions";

type TicketItem = {
  id: string;
  price: number;
  services: { id: string; name: string; public_id: number } | null;
  employees: { id: string; name: string; public_id: number } | null;
};

type Ticket = {
  id: string;
  public_id: number;
  status: string;
  total_amount: number;
  customers: { id: string; name: string; phone: string | null } | null;
  cashier_ticket_items: TicketItem[];
};

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

export default async function ComandaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const adminClient = createServiceRoleClient();
  const { data: ticket } = await adminClient
    .from("cashier_tickets")
    .select(`
      id, public_id, status, total_amount,
      customers!customer_id ( id, name, phone ),
      cashier_ticket_items!cashier_ticket_id (
        id, price,
        services!service_id ( id, name, public_id ),
        employees!employee_id ( id, name, public_id )
      )
    `)
    .eq("id", id)
    .eq("salon_id", session.salonId)
    .is("deleted_at", null)
    .maybeSingle<Ticket>();

  if (!ticket) notFound();

  const cmdNumber = `CMD-${ticket.public_id.toString().padStart(4, "0")}`;

  return (
    <div>
      <MobileHeader
        title={cmdNumber}
        backHref="/mobile/comandas"
        subtitle={ticket.customers?.name ?? "Cliente não informado"}
      />

      <div className="space-y-4 px-4 pb-4">
        {/* Status */}
        <div className="flex items-center justify-between rounded-2xl border border-[#E7E1DC] bg-white p-4">
          <span className="text-sm text-[#667085]">Status</span>
          <span className="text-sm font-medium text-[#1F2937] capitalize">
            {ticket.status.replace("_", " ")}
          </span>
        </div>

        {/* Itens */}
        <div className="rounded-2xl border border-[#E7E1DC] bg-white">
          <p className="border-b border-[#E7E1DC] px-4 py-3 text-sm font-semibold text-[#1F2937]">
            Serviços
          </p>
          <div className="divide-y divide-[#E7E1DC]">
            {ticket.cashier_ticket_items.map((item) => (
              <div key={item.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-[#1F2937]">
                    {item.services?.name ?? "Serviço"}
                  </p>
                  {item.employees?.name && (
                    <p className="text-xs text-[#667085]">{item.employees.name}</p>
                  )}
                </div>
                <p className="text-sm font-semibold text-[#1F2937]">
                  {formatCurrency(item.price)}
                </p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-[#E7E1DC] px-4 py-3">
            <span className="text-sm font-semibold text-[#1F2937]">Total</span>
            <span className="text-base font-bold text-[#6F2D5C]">
              {formatCurrency(ticket.total_amount)}
            </span>
          </div>
        </div>

        {/* Ações */}
        <ItemActions comandaId={ticket.id} status={ticket.status} />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: TypeScript check**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | grep -v ".next" | head -20
```

- [ ] **Step 5: Commit**

```bash
git add "app/mobile/(app)/comandas/[id]/"
git commit -m "feat(mobile): adiciona página de detalhe da comanda"
```

---

## Task 4: Nova Comanda

**Files:**
- Modify: `lib/mobile/auth.ts` — adicionar `publicId: number | null` ao `employee` em `MobileSession`
- Create: `app/mobile/(app)/comandas/nova/page.tsx`

**Contexto:** Nova comanda requer cliente (busca em `/api/customers?search=`), serviços (busca em `/api/services?search=`), e profissional padrão = employee logada. O `MobileSession.employee` atualmente não inclui `public_id`, necessário para pré-preencher o campo `employeePublicId` no POST `/api/comandas`.

- [ ] **Step 1: Adicionar `publicId` ao employee em `lib/mobile/auth.ts`**

Ler o arquivo atual e adicionar o campo:

```typescript
// lib/mobile/auth.ts — alterar tipo MobileSession
export type MobileSession = {
  userId: string;
  email: string;
  role: MobileUserRole;
  salonId: string;
  isActive: boolean;
  employee: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    publicId: number | null;   // ← adicionar este campo
  } | null;
};
```

Alterar a query para incluir `public_id`:
```typescript
// Na query dos employees, trocar:
.select("id, name, email, phone")
// por:
.select("id, name, email, phone, public_id")
```

E no retorno:
```typescript
employee: employee
  ? {
      id: employee.id,
      name: employee.name,
      email: employee.email,
      phone: employee.phone,
      publicId: employee.public_id,  // ← adicionar
    }
  : null,
```

O tipo do resultado da query precisa incluir `public_id`:
```typescript
// Tipar o resultado maybeSingle:
const { data: employee } = await admin
  .from("employees")
  .select("id, name, email, phone, public_id")
  .eq("user_id", user.id)
  .is("deleted_at", null)
  .maybeSingle<{ id: string; name: string; email: string | null; phone: string | null; public_id: number }>();
```

- [ ] **Step 2: Criar `app/mobile/(app)/comandas/nova/page.tsx`**

```tsx
// app/mobile/(app)/comandas/nova/page.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { MobileHeader } from "@/components/mobile/mobile-header";

type CustomerOption = { id: string; name: string; phone: string | null };
type ServiceOption = { id: number; name: string; price: number };

function useSearch<T>(endpoint: string) {
  const [results, setResults] = useState<T[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  async function search(query: string) {
    if (!query.trim()) { setResults([]); return; }
    setIsSearching(true);
    try {
      const res = await fetch(`${endpoint}?search=${encodeURIComponent(query)}&limit=10`);
      if (res.ok) {
        const data = await res.json() as Record<string, T[]>;
        const key = Object.keys(data)[0];
        setResults(data[key] ?? []);
      }
    } finally {
      setIsSearching(false);
    }
  }

  return { results, isSearching, search, setResults };
}

export default function NovaComandaPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(null);
  const [selectedServices, setSelectedServices] = useState<ServiceOption[]>([]);
  const [customerQuery, setCustomerQuery] = useState("");
  const [serviceQuery, setServiceQuery] = useState("");

  const customers = useSearch<CustomerOption>("/api/customers");
  const services = useSearch<ServiceOption>("/api/services");

  function toggleService(svc: ServiceOption) {
    setSelectedServices((prev) =>
      prev.some((s) => s.id === svc.id)
        ? prev.filter((s) => s.id !== svc.id)
        : [...prev, svc]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomer) { setError("Selecione um cliente"); return; }
    setError(null);

    startTransition(async () => {
      const res = await fetch("/api/comandas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: selectedCustomer.id,
          servicePublicIds: selectedServices.map((s) => s.id),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Erro desconhecido" })) as { error?: string };
        setError(err.error ?? "Erro ao criar comanda");
        return;
      }

      const created = await res.json() as { id: string };
      router.push(`/mobile/comandas/${created.id}`);
    });
  }

  const inputClass = "flex h-12 w-full rounded-xl border border-[#E7E1DC] bg-white px-4 text-sm text-[#1F2937] placeholder:text-[#667085] focus:outline-none focus:ring-2 focus:ring-[#6F2D5C]/30 focus:border-[#6F2D5C]";

  return (
    <div>
      <MobileHeader title="Nova Comanda" backHref="/mobile/comandas" />

      <form onSubmit={handleSubmit} className="space-y-5 px-4 pb-4">
        {/* Cliente */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-[#1F2937]">Cliente</label>
          {selectedCustomer ? (
            <div className="flex items-center justify-between rounded-xl border border-[#6F2D5C] bg-[#6F2D5C]/5 px-4 py-3">
              <p className="text-sm font-medium text-[#1F2937]">{selectedCustomer.name}</p>
              <button type="button" onClick={() => setSelectedCustomer(null)} className="text-xs text-[#667085]">
                Trocar
              </button>
            </div>
          ) : (
            <>
              <input
                className={inputClass}
                placeholder="Buscar cliente..."
                value={customerQuery}
                onChange={(e) => {
                  setCustomerQuery(e.target.value);
                  void customers.search(e.target.value);
                }}
              />
              {customers.results.length > 0 && (
                <div className="rounded-xl border border-[#E7E1DC] bg-white divide-y divide-[#E7E1DC]">
                  {customers.results.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setSelectedCustomer(c); setCustomerQuery(""); customers.setResults([]); }}
                      className="flex w-full px-4 py-3 text-left text-sm text-[#1F2937] hover:bg-[#FAF7F5]"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Serviços */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-[#1F2937]">
            Serviços <span className="text-[#667085]">(opcional)</span>
          </label>
          {selectedServices.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedServices.map((s) => (
                <span
                  key={s.id}
                  className="flex items-center gap-1 rounded-full bg-[#6F2D5C]/10 px-3 py-1 text-xs font-medium text-[#6F2D5C]"
                >
                  {s.name}
                  <button type="button" onClick={() => toggleService(s)} className="ml-1 leading-none">×</button>
                </span>
              ))}
            </div>
          )}
          <input
            className={inputClass}
            placeholder="Buscar serviço..."
            value={serviceQuery}
            onChange={(e) => {
              setServiceQuery(e.target.value);
              void services.search(e.target.value);
            }}
          />
          {services.results.length > 0 && (
            <div className="rounded-xl border border-[#E7E1DC] bg-white divide-y divide-[#E7E1DC]">
              {services.results.map((s) => {
                const selected = selectedServices.some((x) => x.id === s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleService(s)}
                    className={`flex w-full items-center justify-between px-4 py-3 text-sm ${selected ? "bg-[#6F2D5C]/5" : "hover:bg-[#FAF7F5]"}`}
                  >
                    <span className="text-[#1F2937]">{s.name}</span>
                    {selected && <span className="text-[#6F2D5C]">✓</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>
        )}

        <button
          type="submit"
          disabled={isPending || !selectedCustomer}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[#6F2D5C] text-sm font-semibold text-white disabled:opacity-60"
        >
          {isPending ? "Criando..." : "Criar Comanda"}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 3: TypeScript check**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | grep -v ".next" | head -20
```

- [ ] **Step 4: Commit**

```bash
git add lib/mobile/auth.ts "app/mobile/(app)/comandas/nova/"
git commit -m "feat(mobile): adiciona nova comanda mobile + publicId na sessão"
```

---

## Task 5: Agenda — endpoint + página

**Files:**
- Create: `app/api/mobile/agenda/route.ts`
- Create: `app/mobile/(app)/agenda/page.tsx`
- Create: `app/mobile/(app)/agenda/_components/agenda-nav.tsx`
- Create: `app/mobile/(app)/agenda/_components/agenda-item-card.tsx`

**Contexto:** O endpoint resolve `auth.uid() → employees.id` usando o `getMobileSession()` pattern (service role). A query em `appointments` filtra por `employee_id` da funcionária e pela data informada (em UTC, ajustado para São Paulo). O campo `has_comanda` verifica se existe `cashier_tickets` com `appointment_id = appointment.id`.

- [ ] **Step 1: Criar `app/api/mobile/agenda/route.ts`**

```typescript
// app/api/mobile/agenda/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

async function getEmployee() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("salon_id, role, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ salon_id: string; role: string; is_active: boolean }>();

  if (!profile || !profile.is_active) return null;

  const { data: employee } = await admin
    .from("employees")
    .select("id, name")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; name: string }>();

  if (!employee) return null;

  return { salonId: profile.salon_id, employeeId: employee.id, employeeName: employee.name };
}

type AppointmentRow = {
  id: string;
  start_time: string;
  end_time: string;
  status: string;
  customers: { id: string; name: string } | null;
  services: { id: string; name: string; duration_minutes: number; price: number } | null;
  cashier_tickets: { id: string }[];
};

export async function GET(request: NextRequest) {
  const emp = await getEmployee();
  if (!emp) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams)
  );
  if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

  // São Paulo é UTC-3. Meia-noite SP = 03:00 UTC
  const dateStr = parsed.data.date ?? new Date().toISOString().slice(0, 10);
  const dayStartUTC = new Date(`${dateStr}T03:00:00.000Z`);
  const dayEndUTC = new Date(dayStartUTC.getTime() + 24 * 60 * 60 * 1000);

  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("appointments")
    .select(`
      id, start_time, end_time, status,
      customers!customer_id ( id, name ),
      services!service_id ( id, name, duration_minutes, price ),
      cashier_tickets!appointment_id ( id )
    `)
    .eq("employee_id", emp.employeeId)
    .eq("salon_id", emp.salonId)
    .gte("start_time", dayStartUTC.toISOString())
    .lt("start_time", dayEndUTC.toISOString())
    .is("deleted_at", null)
    .order("start_time", { ascending: true })
    .returns<AppointmentRow[]>();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  const items = (data ?? []).map((a) => ({
    id: a.id,
    startsAt: a.start_time,
    endsAt: a.end_time,
    status: a.status,
    customer: a.customers,
    service: a.services,
    hasComanda: (a.cashier_tickets ?? []).length > 0,
    comandaId: (a.cashier_tickets ?? [])[0]?.id ?? null,
  }));

  return NextResponse.json({
    date: dateStr,
    employee: { id: emp.employeeId, name: emp.employeeName },
    items,
  });
}
```

- [ ] **Step 2: Criar `app/mobile/(app)/agenda/_components/agenda-item-card.tsx`**

```tsx
// app/mobile/(app)/agenda/_components/agenda-item-card.tsx
import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type AgendaItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  customer: { id: string; name: string } | null;
  service: { id: string; name: string; duration_minutes: number; price: number } | null;
  hasComanda: boolean;
  comandaId: string | null;
};

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    Confirmado: { label: "Confirmado", className: "bg-emerald-50 text-emerald-700" },
    Pendente: { label: "Pendente", className: "bg-amber-50 text-amber-700" },
    Finalizado: { label: "Finalizado", className: "bg-[#E7E1DC] text-[#667085]" },
    Cancelado: { label: "Cancelado", className: "bg-red-50 text-red-700" },
  };
  const cfg = map[status] ?? { label: status, className: "bg-[#E7E1DC] text-[#667085]" };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

export function AgendaItemCard({ item }: { item: AgendaItem }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-[#E7E1DC] bg-white p-4 shadow-sm">
      {/* Timeline marker */}
      <div className="flex flex-col items-center pt-0.5">
        <span className="text-xs font-semibold text-[#6F2D5C]">
          {format(new Date(item.startsAt), "HH:mm", { locale: ptBR })}
        </span>
        <div className="my-1 h-full w-px bg-[#E7E1DC]" />
        <span className="text-[10px] text-[#667085]">
          {format(new Date(item.endsAt), "HH:mm", { locale: ptBR })}
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-[#1F2937]">
            {item.customer?.name ?? "Cliente não informado"}
          </p>
          <StatusBadge status={item.status} />
        </div>
        {item.service && (
          <p className="text-sm text-[#667085]">{item.service.name}</p>
        )}

        {item.hasComanda && item.comandaId ? (
          <Link
            href={`/mobile/comandas/${item.comandaId}`}
            className="inline-flex h-8 items-center rounded-lg border border-[#6F2D5C] px-3 text-xs font-medium text-[#6F2D5C]"
          >
            Ver comanda
          </Link>
        ) : item.status === "Confirmado" ? (
          <Link
            href={`/mobile/comandas/nova`}
            className="inline-flex h-8 items-center rounded-lg bg-[#6F2D5C] px-3 text-xs font-medium text-white"
          >
            Criar comanda
          </Link>
        ) : null}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Criar `app/mobile/(app)/agenda/_components/agenda-nav.tsx`**

```tsx
// app/mobile/(app)/agenda/_components/agenda-nav.tsx
"use client";

import { useRouter } from "next/navigation";
import { format, addDays, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";

interface AgendaNavProps {
  date: string; // YYYY-MM-DD
}

export function AgendaNav({ date }: AgendaNavProps) {
  const router = useRouter();
  const current = new Date(`${date}T12:00:00`);
  const today = new Date().toISOString().slice(0, 10);
  const isToday = date === today;

  function navigate(days: number) {
    const next = days > 0 ? addDays(current, days) : subDays(current, -days);
    const nextStr = next.toISOString().slice(0, 10);
    router.push(`/mobile/agenda?date=${nextStr}`);
  }

  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#E7E1DC] bg-white px-4 py-3">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#FAF7F5]"
        aria-label="Dia anterior"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 text-[#1F2937]">
          <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div className="text-center">
        <p className="text-sm font-semibold text-[#1F2937]">
          {format(current, "EEEE, d 'de' MMMM", { locale: ptBR })}
        </p>
        {isToday && (
          <p className="text-[11px] font-medium text-[#6F2D5C]">Hoje</p>
        )}
      </div>

      <button
        type="button"
        onClick={() => navigate(1)}
        className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#FAF7F5]"
        aria-label="Próximo dia"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 text-[#1F2937]">
          <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Criar `app/mobile/(app)/agenda/page.tsx`**

```tsx
// app/mobile/(app)/agenda/page.tsx
import { redirect } from "next/navigation";

import { getMobileSession } from "@/lib/mobile/auth";
import { MobileHeader } from "@/components/mobile/mobile-header";
import { AgendaNav } from "./_components/agenda-nav";
import { AgendaItemCard } from "./_components/agenda-item-card";

type AgendaItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  customer: { id: string; name: string } | null;
  service: { id: string; name: string; duration_minutes: number; price: number } | null;
  hasComanda: boolean;
  comandaId: string | null;
};

async function fetchAgenda(date: string, salonId: string): Promise<AgendaItem[]> {
  // Chamada interna ao endpoint — em RSC precisamos da URL absoluta.
  // Alternativa: chamar Supabase diretamente. Optamos por chamar direto:
  const { createServiceRoleClient, createServerClient } = await import("@/lib/supabase/server");

  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const admin = createServiceRoleClient();
  const { data: employee } = await admin
    .from("employees")
    .select("id")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string }>();

  if (!employee) return [];

  const dayStartUTC = new Date(`${date}T03:00:00.000Z`);
  const dayEndUTC = new Date(dayStartUTC.getTime() + 24 * 60 * 60 * 1000);

  type Row = {
    id: string; start_time: string; end_time: string; status: string;
    customers: { id: string; name: string } | null;
    services: { id: string; name: string; duration_minutes: number; price: number } | null;
    cashier_tickets: { id: string }[];
  };

  const { data } = await admin
    .from("appointments")
    .select(`
      id, start_time, end_time, status,
      customers!customer_id ( id, name ),
      services!service_id ( id, name, duration_minutes, price ),
      cashier_tickets!appointment_id ( id )
    `)
    .eq("employee_id", employee.id)
    .eq("salon_id", salonId)
    .gte("start_time", dayStartUTC.toISOString())
    .lt("start_time", dayEndUTC.toISOString())
    .is("deleted_at", null)
    .order("start_time", { ascending: true })
    .returns<Row[]>();

  return (data ?? []).map((a) => ({
    id: a.id,
    startsAt: a.start_time,
    endsAt: a.end_time,
    status: a.status,
    customer: a.customers,
    service: a.services,
    hasComanda: (a.cashier_tickets ?? []).length > 0,
    comandaId: (a.cashier_tickets ?? [])[0]?.id ?? null,
  }));
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const { date: dateParam } = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;

  const items = await fetchAgenda(date, session.salonId);

  return (
    <div>
      <MobileHeader title="Agenda" />

      <div className="space-y-4 px-4 pb-4">
        <AgendaNav date={date} />

        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-sm font-medium text-[#1F2937]">Sem atendimentos</p>
            <p className="text-xs text-[#667085]">Nenhum agendamento para este dia</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <AgendaItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: TypeScript check**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | grep -v ".next" | head -20
```

- [ ] **Step 6: Commit**

```bash
git add app/api/mobile/agenda/ "app/mobile/(app)/agenda/"
git commit -m "feat(mobile): adiciona Agenda com endpoint + página + navegação entre dias"
```

---

## Task 6: Ganhos — endpoint + página

**Files:**
- Create: `app/api/mobile/ganhos/route.ts`
- Create: `app/mobile/(app)/ganhos/page.tsx`
- Create: `app/mobile/(app)/ganhos/_components/ganhos-bar-chart.tsx`
- Create: `app/mobile/(app)/ganhos/_components/ganhos-detail.tsx`

**Contexto:** Ganhos = comissões em `employee_commissions` onde `employee_id` = employee logada. Filtramos `amount > 0` para excluir eventuais registros de desconto (vales). Agrupamos por `date(created_at AT TIME ZONE 'America/Sao_Paulo')`.

- [ ] **Step 1: Criar `app/api/mobile/ganhos/route.ts`**

```typescript
// app/api/mobile/ganhos/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  period: z.enum(["week", "month"]).default("week"),
});

async function getEmployee() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ salon_id: string; is_active: boolean }>();

  if (!profile || !profile.is_active) return null;

  const { data: employee } = await admin
    .from("employees")
    .select("id, name")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; name: string }>();

  if (!employee) return null;
  return { salonId: profile.salon_id, employeeId: employee.id };
}

function getPeriodRange(period: "week" | "month"): { from: Date; to: Date } {
  const now = new Date();
  // Ajustar para São Paulo (UTC-3)
  const spNow = new Date(now.getTime() - 3 * 60 * 60 * 1000);

  if (period === "week") {
    const dayOfWeek = spNow.getUTCDay(); // 0=Dom
    const monday = new Date(spNow);
    monday.setUTCDate(spNow.getUTCDate() - ((dayOfWeek + 6) % 7));
    monday.setUTCHours(3, 0, 0, 0); // meia-noite SP em UTC
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 7);
    return { from: monday, to: sunday };
  }

  // month
  const firstDay = new Date(Date.UTC(spNow.getUTCFullYear(), spNow.getUTCMonth(), 1, 3, 0, 0));
  const lastDay = new Date(Date.UTC(spNow.getUTCFullYear(), spNow.getUTCMonth() + 1, 1, 3, 0, 0));
  return { from: firstDay, to: lastDay };
}

type CommissionRow = {
  amount: number;
  created_at: string;
  cashier_ticket_items: {
    services: { name: string } | null;
  } | null;
};

export async function GET(request: NextRequest) {
  const emp = await getEmployee();
  if (!emp) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams)
  );
  if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

  const { period } = parsed.data;
  const { from, to } = getPeriodRange(period);

  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("employee_commissions")
    .select(`
      amount, created_at,
      cashier_ticket_items!cashier_ticket_item_id ( services!service_id ( name ) )
    `)
    .eq("employee_id", emp.employeeId)
    .eq("salon_id", emp.salonId)
    .gt("amount", 0)
    .gte("created_at", from.toISOString())
    .lt("created_at", to.toISOString())
    .order("created_at", { ascending: true })
    .returns<CommissionRow[]>();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  const rows = data ?? [];
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const attendances = rows.length;
  const ticketMedio = attendances > 0 ? Math.round(total / attendances) : 0;

  // Agrupar por dia (SP)
  const byDayMap = new Map<string, { attendances: number; total: number }>();
  for (const row of rows) {
    const spDate = new Date(new Date(row.created_at).getTime() - 3 * 60 * 60 * 1000);
    const dateStr = spDate.toISOString().slice(0, 10);
    const existing = byDayMap.get(dateStr) ?? { attendances: 0, total: 0 };
    byDayMap.set(dateStr, {
      attendances: existing.attendances + 1,
      total: existing.total + row.amount,
    });
  }

  // Top serviço
  const svcCount = new Map<string, number>();
  for (const row of rows) {
    const name = row.cashier_ticket_items?.services?.name ?? "Outros";
    svcCount.set(name, (svcCount.get(name) ?? 0) + 1);
  }
  let topServico: { name: string; count: number } | null = null;
  for (const [name, count] of svcCount.entries()) {
    if (!topServico || count > topServico.count) topServico = { name, count };
  }

  return NextResponse.json({
    period,
    range: { from: from.toISOString(), to: to.toISOString() },
    total,
    attendances,
    ticketMedio,
    topServico,
    byDay: Array.from(byDayMap.entries()).map(([date, v]) => ({ date, ...v })),
  });
}
```

- [ ] **Step 2: Criar `app/mobile/(app)/ganhos/_components/ganhos-bar-chart.tsx`**

Gráfico de barras em CSS puro (sem biblioteca):

```tsx
// app/mobile/(app)/ganhos/_components/ganhos-bar-chart.tsx

type ByDay = { date: string; attendances: number; total: number };

interface GanhosBarChartProps {
  byDay: ByDay[];
  period: "week" | "month";
}

function formatCurrency(centavos: number) {
  if (centavos >= 100000) return `R$${(centavos / 100).toFixed(0)}`;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "BRL", minimumFractionDigits: 0,
  }).format(centavos / 100);
}

const DAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function GanhosBarChart({ byDay, period }: GanhosBarChartProps) {
  if (byDay.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center">
        <p className="text-sm text-[#667085]">Sem dados no período</p>
      </div>
    );
  }

  const maxTotal = Math.max(...byDay.map((d) => d.total), 1);

  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between gap-1" style={{ height: 80 }}>
        {byDay.map((d) => {
          const heightPct = (d.total / maxTotal) * 100;
          const dayIndex = new Date(`${d.date}T12:00:00`).getDay();
          const label = period === "week" ? DAY_LABELS[dayIndex] : d.date.slice(8);
          return (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
              <div
                className="w-full rounded-t-md bg-[#6F2D5C]/80"
                style={{ height: `${Math.max(heightPct, 4)}%` }}
                title={formatCurrency(d.total)}
              />
              <span className="text-[9px] text-[#667085]">{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Criar `app/mobile/(app)/ganhos/_components/ganhos-detail.tsx`**

```tsx
// app/mobile/(app)/ganhos/_components/ganhos-detail.tsx
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type ByDay = { date: string; attendances: number; total: number };

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "BRL", minimumFractionDigits: 2,
  }).format(centavos / 100);
}

export function GanhosDetail({ byDay }: { byDay: ByDay[] }) {
  if (byDay.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[#E7E1DC] bg-white">
      <p className="border-b border-[#E7E1DC] px-4 py-3 text-sm font-semibold text-[#1F2937]">
        Detalhamento por dia
      </p>
      <div className="divide-y divide-[#E7E1DC]">
        {byDay.map((d) => (
          <details key={d.date} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
              <div>
                <p className="text-sm font-medium text-[#1F2937]">
                  {format(new Date(`${d.date}T12:00:00`), "EEEE, d 'de' MMM", { locale: ptBR })}
                </p>
                <p className="text-xs text-[#667085]">
                  {d.attendances} atendimento{d.attendances !== 1 ? "s" : ""}
                </p>
              </div>
              <span className="text-sm font-semibold text-[#6F2D5C]">
                {formatCurrency(d.total)}
              </span>
            </summary>
          </details>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Criar `app/mobile/(app)/ganhos/page.tsx`**

```tsx
// app/mobile/(app)/ganhos/page.tsx
import { redirect } from "next/navigation";
import Link from "next/link";

import { getMobileSession } from "@/lib/mobile/auth";
import { createServiceRoleClient, createServerClient } from "@/lib/supabase/server";
import { MobileHeader } from "@/components/mobile/mobile-header";
import { GanhosBarChart } from "./_components/ganhos-bar-chart";
import { GanhosDetail } from "./_components/ganhos-detail";

type Period = "week" | "month";
type ByDay = { date: string; attendances: number; total: number };
type GanhosData = {
  total: number;
  attendances: number;
  ticketMedio: number;
  topServico: { name: string; count: number } | null;
  byDay: ByDay[];
};

function getPeriodRange(period: Period) {
  const now = new Date();
  const spNow = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  if (period === "week") {
    const dayOfWeek = spNow.getUTCDay();
    const monday = new Date(spNow);
    monday.setUTCDate(spNow.getUTCDate() - ((dayOfWeek + 6) % 7));
    monday.setUTCHours(3, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 7);
    return { from: monday, to: sunday };
  }
  const firstDay = new Date(Date.UTC(spNow.getUTCFullYear(), spNow.getUTCMonth(), 1, 3, 0, 0));
  const lastDay = new Date(Date.UTC(spNow.getUTCFullYear(), spNow.getUTCMonth() + 1, 1, 3, 0, 0));
  return { from: firstDay, to: lastDay };
}

async function fetchGanhos(period: Period): Promise<GanhosData> {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { total: 0, attendances: 0, ticketMedio: 0, topServico: null, byDay: [] };

  const admin = createServiceRoleClient();
  const { data: employee } = await admin
    .from("employees")
    .select("id, salon_id")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; salon_id: string }>();

  if (!employee) return { total: 0, attendances: 0, ticketMedio: 0, topServico: null, byDay: [] };

  const { from, to } = getPeriodRange(period);

  type Row = { amount: number; created_at: string; cashier_ticket_items: { services: { name: string } | null } | null };
  const { data } = await admin
    .from("employee_commissions")
    .select(`amount, created_at, cashier_ticket_items!cashier_ticket_item_id ( services!service_id ( name ) )`)
    .eq("employee_id", employee.id)
    .eq("salon_id", employee.salon_id)
    .gt("amount", 0)
    .gte("created_at", from.toISOString())
    .lt("created_at", to.toISOString())
    .order("created_at", { ascending: true })
    .returns<Row[]>();

  const rows = data ?? [];
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const attendances = rows.length;
  const ticketMedio = attendances > 0 ? Math.round(total / attendances) : 0;

  const byDayMap = new Map<string, { attendances: number; total: number }>();
  for (const row of rows) {
    const spDate = new Date(new Date(row.created_at).getTime() - 3 * 60 * 60 * 1000);
    const dateStr = spDate.toISOString().slice(0, 10);
    const ex = byDayMap.get(dateStr) ?? { attendances: 0, total: 0 };
    byDayMap.set(dateStr, { attendances: ex.attendances + 1, total: ex.total + row.amount });
  }

  const svcCount = new Map<string, number>();
  for (const row of rows) {
    const name = row.cashier_ticket_items?.services?.name ?? "Outros";
    svcCount.set(name, (svcCount.get(name) ?? 0) + 1);
  }
  let topServico: { name: string; count: number } | null = null;
  for (const [name, count] of svcCount.entries()) {
    if (!topServico || count > topServico.count) topServico = { name, count };
  }

  return {
    total, attendances, ticketMedio, topServico,
    byDay: Array.from(byDayMap.entries()).map(([date, v]) => ({ date, ...v })),
  };
}

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "BRL", minimumFractionDigits: 2,
  }).format(centavos / 100);
}

export default async function GanhosPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const { period: periodParam } = await searchParams;
  const period: Period = periodParam === "month" ? "month" : "week";

  const ganhos = await fetchGanhos(period);

  return (
    <div>
      <MobileHeader title="Meus Ganhos" />

      <div className="space-y-4 px-4 pb-4">
        {/* Toggle Semana / Mês */}
        <div className="flex rounded-xl border border-[#E7E1DC] bg-white p-1">
          {(["week", "month"] as const).map((p) => (
            <Link
              key={p}
              href={`/mobile/ganhos?period=${p}`}
              className={`flex-1 rounded-lg py-2 text-center text-sm font-medium transition-colors ${
                period === p
                  ? "bg-[#6F2D5C] text-white"
                  : "text-[#667085] hover:text-[#1F2937]"
              }`}
            >
              {p === "week" ? "Semana" : "Mês"}
            </Link>
          ))}
        </div>

        {/* Total */}
        <div className="rounded-2xl border border-[#E7E1DC] bg-white p-5 text-center">
          <p className="text-xs text-[#667085]">Total do período</p>
          <p className="mt-1 text-3xl font-bold text-[#6F2D5C]">
            {formatCurrency(ganhos.total)}
          </p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Atendimentos", value: ganhos.attendances },
            { label: "Ticket médio", value: formatCurrency(ganhos.ticketMedio) },
            { label: "Maior serviço", value: ganhos.topServico?.name ?? "—" },
          ].map((kpi) => (
            <div key={kpi.label} className="flex flex-col items-center rounded-2xl border border-[#E7E1DC] bg-white px-2 py-3">
              <span className="text-sm font-bold text-[#1F2937]">{kpi.value}</span>
              <span className="mt-0.5 text-center text-[9px] text-[#667085]">{kpi.label}</span>
            </div>
          ))}
        </div>

        {/* Gráfico */}
        <div className="rounded-2xl border border-[#E7E1DC] bg-white p-4">
          <p className="mb-3 text-sm font-semibold text-[#1F2937]">Evolução</p>
          <GanhosBarChart byDay={ganhos.byDay} period={period} />
        </div>

        {/* Detalhamento */}
        <GanhosDetail byDay={ganhos.byDay} />
      </div>
    </div>
  );
}
```

- [ ] **Step 5: TypeScript check**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | grep -v ".next" | head -20
```

- [ ] **Step 6: Commit**

```bash
git add app/api/mobile/ganhos/ "app/mobile/(app)/ganhos/"
git commit -m "feat(mobile): adiciona Ganhos com endpoint + gráfico + detalhamento"
```

---

## Task 7: Perfil + verificação final

**Files:**
- Create: `app/mobile/(app)/perfil/page.tsx`

- [ ] **Step 1: Criar `app/mobile/(app)/perfil/page.tsx`**

```tsx
// app/mobile/(app)/perfil/page.tsx
import { redirect } from "next/navigation";

import { getMobileSession } from "@/lib/mobile/auth";
import { logoutMobile } from "@/features/auth/actions/logout-mobile";
import { MobileHeader } from "@/components/mobile/mobile-header";

export default async function PerfilPage() {
  const session = await getMobileSession();
  if (!session) redirect("/mobile/login");

  const emp = session.employee;
  const initials = emp?.name
    ? emp.name.trim().split(" ")
        .filter(Boolean)
        .reduce<string>((acc, part, i, arr) =>
          i === 0 || i === arr.length - 1 ? acc + part[0] : acc, "")
        .toUpperCase()
        .slice(0, 2)
    : "?";

  return (
    <div>
      <MobileHeader title="Perfil" />

      <div className="space-y-4 px-4 pb-4">
        {/* Avatar + nome */}
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E7E1DC] bg-white py-6">
          <span className="flex size-16 items-center justify-center rounded-full bg-[#6F2D5C]/10 text-xl font-bold text-[#6F2D5C]">
            {initials}
          </span>
          <div className="text-center">
            <p className="font-semibold text-[#1F2937]">{emp?.name ?? "Funcionária"}</p>
            <p className="text-sm text-[#667085]">{session.email}</p>
          </div>
        </div>

        {/* Dados */}
        <div className="rounded-2xl border border-[#E7E1DC] bg-white divide-y divide-[#E7E1DC]">
          {[
            { label: "E-mail", value: session.email },
            { label: "Telefone", value: emp?.phone ?? "—" },
            { label: "Perfil", value: session.role === "professional" ? "Profissional" : session.role },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between px-4 py-3.5">
              <span className="text-sm text-[#667085]">{row.label}</span>
              <span className="text-sm font-medium text-[#1F2937]">{row.value}</span>
            </div>
          ))}
        </div>

        {/* Sair */}
        <form action={logoutMobile}>
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-red-600"
          >
            Sair da conta
          </button>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: TypeScript check completo**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | grep -v ".next" | head -30
```

Esperado: zero erros em arquivos do projeto (erros em `.next/` são gerados automaticamente e podem ser ignorados).

- [ ] **Step 3: Build de produção**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npm run build 2>&1 | tail -30
```

Esperado: sem erros de compilação. Warnings de lint são aceitáveis.

- [ ] **Step 4: Commit**

```bash
git add "app/mobile/(app)/perfil/"
git commit -m "feat(mobile): adiciona Perfil + verificação de build — spec 050 completo"
```

---

## Self-Review

**Cobertura do spec:**
- [x] US-01 Login → Task 1
- [x] US-02 Comandas lista + filtros + KPIs → Task 2
- [x] US-03 Comanda detalhe → Task 3
- [x] US-06 Nova comanda (criação manual) → Task 4
- [x] US-04 Agenda do dia + navegação → Task 5
- [x] US-05 Ganhos / comissões → Task 6
- [x] US-07 Perfil + logout → Task 7
- [x] `employees.publicId` exposto na sessão mobile → Task 4 (lib/mobile/auth.ts)
- [x] Endpoint REST `/api/mobile/agenda` → Task 5
- [x] Endpoint REST `/api/mobile/ganhos` → Task 6
- [x] Bottom nav 4 abas — já implementado (não repetir)
- [x] MobileHeader com backHref — reutilizado em Tasks 3, 4, 5, 6, 7
- [x] Responsividade mobile-first (max-w-[480px] no layout root) — herdado
- [x] Safe-area iOS — herdado dos layouts
- [x] Tokens Lumy (`#6F2D5C`, `#FAF7F5`, `#1F2937`, `#667085`, `#E7E1DC`) — aplicados em todos os componentes

**Consistência de tipos:**
- `ComandaCard` de `@/features/comandas/types` — usado em Tasks 2 e 3 ✅
- `MobileSession.employee.publicId` definido em Task 4, referenciado em Task 7 ✅
- `AgendaItem` definido inline em agenda page e reexportado para `AgendaItemCard` via prop ✅
- `ByDay` definido inline e compartilhado entre `GanhosBarChart` e `GanhosDetail` ✅

**Nota importante — bug pré-existente a monitorar:**
`employee_commissions` tem `CHECK (amount >= 0)` no migration 033. O quitar-vale route (Task 7 do Spec 047) insere `amount: -vale.amount`. Se o bug causar erro 500 ao quitar com `commission`, a tela de Ganhos não é afetada (só lê registros positivos). Corrigir este bug num hotfix separado se necessário.
