# Caixa Operacional Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar a nova tela `/caixa` do Lumy para operação diária do caixa, com resumo do dia, formas de pagamento, comandas ativas e fechamento de comanda em modal.

**Architecture:** Criar um módulo client `features/caixa` que reaproveita hooks e endpoints existentes de `features/commands`, sem criar novas regras financeiras. A rota `/caixa` entra no App Router como página do dashboard e o item de navegação entra no menu Operação; `/fluxo-caixa` permanece no menu Financeiro.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, React 19, TanStack Query, Tailwind CSS, shadcn/Radix Dialog, lucide-react, sonner, Lumy Design System

---

## Contexto Crítico

- Ler antes de implementar:
  - `AGENTS.md`
  - `lumy-design-system/project/RESPONSIVIDADE.md`
  - `lumy-design-system/project/README.md`
  - `lumy-design-system/project/colors_and_type.css`
  - `docs/superpowers/specs/2026-04-28-caixa-operacional-design.md`
- Next.js usado no projeto: `next@16.2.4`.
- Valores de `features/commands` estão em reais na UI e nos hooks existentes.
- Banco continua em centavos, mas esta implementação não toca em migrations.
- Endpoints já existentes:
  - `GET /api/cashier/summary-today`
  - `GET /api/commands/open`
  - `GET /api/commands/[id]`
  - `POST /api/commands/[id]/close`
- Hooks já existentes:
  - `useCashierSummaryToday`
  - `useOpenCommands`
  - `useCommandDetails`
  - `useCloseCommand`
- Responsividade obrigatória:
  - mobile 320px;
  - tablet 768px;
  - desktop 1024px+;
  - menu acessível;
  - touch target mínimo de 44x44px;
  - lista/tabela de comandas vira cards no mobile;
  - sem overflow horizontal.

## File Map

### Criar

- `app/(dashboard)/caixa/page.tsx`  
  Server component da rota `/caixa`.

- `features/caixa/index.ts`  
  Barrel export do módulo.

- `features/caixa/types.ts`  
  Tipos locais para cards e estados visuais do Caixa.

- `features/caixa/components/caixa-page.tsx`  
  Componente client orquestrador da tela.

- `features/caixa/components/caixa-status-card.tsx`  
  Card de status do caixa do dia.

- `features/caixa/components/caixa-kpi-cards.tsx`  
  Cards principais: Entradas, Saídas, Vendas hoje, Transações.

- `features/caixa/components/resumo-pagamento-cards.tsx`  
  Cards de forma de pagamento: Dinheiro, PIX, Cartão, Total do dia.

- `features/caixa/components/comandas-caixa-list.tsx`  
  Lista responsiva de comandas ativas e acionamento do modal.

- `features/caixa/components/fechar-comanda-caixa-dialog.tsx`  
  Modal de fechamento com detalhes da comanda e pagamentos.

### Modificar

- `components/lumy/dashboard-shell.tsx`  
  Adicionar `Caixa` no menu Operação com ícone `Wallet`, e trocar o item `Funcionários` para `Colaboradores` para alinhar com o Lumy Design System.

---

## Task 1: Base do Módulo e Rota `/caixa`

**Files:**
- Create: `features/caixa/types.ts`
- Create: `features/caixa/index.ts`
- Create: `features/caixa/components/caixa-page.tsx`
- Create: `app/(dashboard)/caixa/page.tsx`

- [ ] **Step 1: Criar os tipos locais**

Criar `features/caixa/types.ts`:

```ts
import type { LucideIcon } from "lucide-react";

export type CaixaTone = "default" | "success" | "danger" | "info" | "warning";

export interface CaixaMetricCard {
  title: string;
  value: string;
  helper?: string;
  icon: LucideIcon;
  tone?: CaixaTone;
}

export interface CaixaActionState {
  selectedCommandId: string | null;
}
```

- [ ] **Step 2: Criar página client mínima**

Criar `features/caixa/components/caixa-page.tsx`:

```tsx
"use client";

export function CaixaPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Caixa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Controle as comandas e os pagamentos do dia.
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Criar barrel export**

Criar `features/caixa/index.ts`:

```ts
export { CaixaPage } from "./components/caixa-page";
export type { CaixaActionState, CaixaMetricCard, CaixaTone } from "./types";
```

- [ ] **Step 4: Criar rota App Router**

Criar `app/(dashboard)/caixa/page.tsx`:

```tsx
import { CaixaPage } from "@/features/caixa";

export default function CaixaRoutePage() {
  return <CaixaPage />;
}
```

- [ ] **Step 5: Verificar build parcial**

Run:

```bash
npm run lint
```

Expected: comando termina sem erros relacionados a `features/caixa` ou `app/(dashboard)/caixa`.

- [ ] **Step 6: Commit**

```bash
git add 'app/(dashboard)/caixa/page.tsx' features/caixa
git commit -m "feat(caixa): adiciona rota operacional"
```

---

## Task 2: Navegação do Menu Operação

**Files:**
- Modify: `components/lumy/dashboard-shell.tsx`

- [ ] **Step 1: Atualizar imports de ícones**

Em `components/lumy/dashboard-shell.tsx`, confirmar que `Wallet` já está importado de `lucide-react`. Se estiver, não duplicar import.

O bloco de imports deve manter `Wallet`:

```tsx
import {
  ArrowLeftRight,
  Bell,
  Calendar,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Menu,
  Scissors,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
```

- [ ] **Step 2: Adicionar Caixa no menu Operação**

Substituir o array `navItems` por:

```tsx
const navItems = [
  { href: "/dashboard", label: "Visão geral", icon: ClipboardList },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/comandas", label: "Comandas", icon: ClipboardList },
  { href: "/caixa", label: "Caixa", icon: Wallet },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/funcionarios", label: "Colaboradores", icon: User },
  { href: "/services", label: "Serviços", icon: Scissors },
];
```

- [ ] **Step 3: Verificar navegação ativa**

Run:

```bash
npm run lint
```

Expected: sem erro de import não usado e sem erro no `dashboard-shell.tsx`.

- [ ] **Step 4: Commit**

```bash
git add components/lumy/dashboard-shell.tsx
git commit -m "feat(caixa): adiciona item no menu operação"
```

---

## Task 3: Status do Caixa e KPIs

**Files:**
- Create: `features/caixa/components/caixa-status-card.tsx`
- Create: `features/caixa/components/caixa-kpi-cards.tsx`
- Modify: `features/caixa/components/caixa-page.tsx`

- [ ] **Step 1: Criar `CaixaStatusCard`**

Criar `features/caixa/components/caixa-status-card.tsx`:

```tsx
"use client";

import { Clock, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { CashierSummaryTodayResponse } from "@/features/commands";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

interface CaixaStatusCardProps {
  summary: CashierSummaryTodayResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function CaixaStatusCard({ summary, isLoading, isError, onRetry }: CaixaStatusCardProps) {
  if (isLoading) {
    return <Skeleton className="h-28 rounded-2xl" />;
  }

  if (isError) {
    return (
      <section className="rounded-2xl border border-destructive/20 bg-card p-5 shadow-sm">
        <p className="text-sm font-semibold text-destructive">Erro ao carregar resumo do caixa</p>
        <Button type="button" variant="outline" className="mt-3 min-h-[44px] rounded-full" onClick={onRetry}>
          Tentar novamente
        </Button>
      </section>
    );
  }

  const openedAt = summary?.cash_open?.opened_at;
  const openedBy = summary?.cash_open?.opened_by;
  const statusLabel = summary?.closed ? "Fechado" : "Aberto";
  const balance = summary?.actual_total ?? 0;

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm md:p-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Wallet className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">Status do caixa</h2>
              <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                {statusLabel}
              </span>
            </div>
            {openedAt ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                <Clock className="size-4" />
                Aberto desde {formatTime(openedAt)}
                {openedBy ? ` por ${openedBy}` : ""}
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Nenhuma abertura registrada para hoje.</p>
            )}
          </div>
        </div>

        <div className="md:text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Saldo atual</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground">{formatCurrency(balance)}</p>
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Criar `CaixaKpiCards`**

Criar `features/caixa/components/caixa-kpi-cards.tsx`:

```tsx
"use client";

import { ArrowDownRight, ArrowUpRight, CreditCard, ReceiptText } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { CashierSummaryTodayResponse } from "@/features/commands";
import type { CaixaMetricCard, CaixaTone } from "../types";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function toneClassName(tone: CaixaTone | undefined): string {
  switch (tone) {
    case "success":
      return "bg-emerald-500/10 text-emerald-700";
    case "danger":
      return "bg-destructive/10 text-destructive";
    case "info":
      return "bg-blue-500/10 text-blue-700";
    case "warning":
      return "bg-amber-500/10 text-amber-700";
    default:
      return "bg-primary/10 text-primary";
  }
}

interface CaixaKpiCardsProps {
  summary: CashierSummaryTodayResponse | undefined;
  isLoading: boolean;
}

export function CaixaKpiCards({ summary, isLoading }: CaixaKpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-32 rounded-2xl" />
        ))}
      </div>
    );
  }

  const cards: CaixaMetricCard[] = [
    {
      title: "Entradas",
      value: formatCurrency(summary?.summary.total ?? 0),
      helper: "Pagamentos registrados",
      icon: ArrowUpRight,
      tone: "success",
    },
    {
      title: "Saídas",
      value: formatCurrency(summary?.expenses.total_expenses ?? 0),
      helper: "Despesas do dia",
      icon: ArrowDownRight,
      tone: "danger",
    },
    {
      title: "Vendas hoje",
      value: formatCurrency(summary?.summary.total ?? 0),
      helper: "Total recebido",
      icon: CreditCard,
      tone: "default",
    },
    {
      title: "Transações",
      value: String(summary?.summary.transactions_count ?? 0),
      helper: "Pagamentos concluídos",
      icon: ReceiptText,
      tone: "info",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <section key={card.title} className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-muted-foreground">{card.title}</p>
              <span className={`flex size-9 items-center justify-center rounded-full ${toneClassName(card.tone)}`}>
                <Icon className="size-4" />
              </span>
            </div>
            <p className="mt-5 text-2xl font-semibold tracking-tight text-foreground">{card.value}</p>
            {card.helper && <p className="mt-1 text-xs text-muted-foreground">{card.helper}</p>}
          </section>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: Integrar na página**

Substituir `features/caixa/components/caixa-page.tsx` por:

```tsx
"use client";

import { useCashierSummaryToday } from "@/features/commands";

import { CaixaKpiCards } from "./caixa-kpi-cards";
import { CaixaStatusCard } from "./caixa-status-card";

export function CaixaPage() {
  const summaryQuery = useCashierSummaryToday();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Caixa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Controle as comandas e os pagamentos do dia.
        </p>
      </div>

      <CaixaStatusCard
        summary={summaryQuery.data}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
        onRetry={() => void summaryQuery.refetch()}
      />

      <CaixaKpiCards summary={summaryQuery.data} isLoading={summaryQuery.isLoading} />
    </div>
  );
}
```

- [ ] **Step 4: Verificar lint**

Run:

```bash
npm run lint
```

Expected: sem erros em `features/caixa/components/caixa-status-card.tsx`, `caixa-kpi-cards.tsx` ou `caixa-page.tsx`.

- [ ] **Step 5: Commit**

```bash
git add features/caixa/components/caixa-page.tsx features/caixa/components/caixa-status-card.tsx features/caixa/components/caixa-kpi-cards.tsx
git commit -m "feat(caixa): adiciona status e indicadores"
```

---

## Task 4: Resumo por Forma de Pagamento

**Files:**
- Create: `features/caixa/components/resumo-pagamento-cards.tsx`
- Modify: `features/caixa/components/caixa-page.tsx`

- [ ] **Step 1: Criar `ResumoPagamentoCards`**

Criar `features/caixa/components/resumo-pagamento-cards.tsx`:

```tsx
"use client";

import { Banknote, CreditCard, Landmark, WalletCards } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { CashierSummaryTodayResponse } from "@/features/commands";
import type { CaixaMetricCard } from "../types";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface ResumoPagamentoCardsProps {
  summary: CashierSummaryTodayResponse | undefined;
  isLoading: boolean;
}

export function ResumoPagamentoCards({ summary, isLoading }: ResumoPagamentoCardsProps) {
  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm md:p-6">
        <Skeleton className="h-5 w-56 rounded-full" />
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-24 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  const cards: CaixaMetricCard[] = [
    { title: "Dinheiro", value: formatCurrency(summary?.summary.dinheiro ?? 0), helper: "Recebido hoje", icon: Banknote, tone: "success" },
    { title: "PIX", value: formatCurrency(summary?.summary.pix ?? 0), helper: "Recebido hoje", icon: Landmark, tone: "info" },
    { title: "Cartão", value: formatCurrency(summary?.summary.cartao ?? 0), helper: "Crédito e débito", icon: CreditCard, tone: "default" },
    { title: "Total do dia", value: formatCurrency(summary?.summary.total ?? 0), helper: `${summary?.summary.transactions_count ?? 0} transações`, icon: WalletCards, tone: "success" },
  ];

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm md:p-6">
      <h2 className="text-base font-semibold text-foreground">Resumo por forma de pagamento</h2>
      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="rounded-2xl border border-border/60 bg-background/40 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Icon className="size-4 text-primary/70" />
                {card.title}
              </div>
              <p className="mt-3 text-xl font-semibold tracking-tight text-foreground">{card.value}</p>
              {card.helper && <p className="mt-1 text-xs text-muted-foreground">{card.helper}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Integrar na página**

Atualizar `features/caixa/components/caixa-page.tsx`:

```tsx
"use client";

import { useCashierSummaryToday } from "@/features/commands";

import { CaixaKpiCards } from "./caixa-kpi-cards";
import { CaixaStatusCard } from "./caixa-status-card";
import { ResumoPagamentoCards } from "./resumo-pagamento-cards";

export function CaixaPage() {
  const summaryQuery = useCashierSummaryToday();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Caixa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Controle as comandas e os pagamentos do dia.
        </p>
      </div>

      <CaixaStatusCard
        summary={summaryQuery.data}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
        onRetry={() => void summaryQuery.refetch()}
      />

      <CaixaKpiCards summary={summaryQuery.data} isLoading={summaryQuery.isLoading} />

      <ResumoPagamentoCards summary={summaryQuery.data} isLoading={summaryQuery.isLoading} />
    </div>
  );
}
```

- [ ] **Step 3: Verificar lint**

Run:

```bash
npm run lint
```

Expected: sem erros no módulo `features/caixa`.

- [ ] **Step 4: Commit**

```bash
git add features/caixa/components/caixa-page.tsx features/caixa/components/resumo-pagamento-cards.tsx
git commit -m "feat(caixa): adiciona resumo por pagamento"
```

---

## Task 5: Modal de Fechamento da Comanda

**Files:**
- Create: `features/caixa/components/fechar-comanda-caixa-dialog.tsx`

- [ ] **Step 1: Criar modal com detalhes e pagamentos**

Criar `features/caixa/components/fechar-comanda-caixa-dialog.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";
import { Plus, Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useCloseCommand,
  useCommandDetails,
  type PaymentEntry,
  type PaymentMethod,
} from "@/features/commands";

interface FecharComandaCaixaDialogProps {
  commandId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClosed: () => void;
}

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDateTime(isoString: string): string {
  return new Date(isoString).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function parseMonetaryInput(raw: string): number {
  if (!raw.trim()) return 0;
  const cleaned = raw.trim().replace(/[^\d,.]/g, "");
  let normalized = cleaned;
  if (normalized.includes(",") && normalized.includes(".")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else if (normalized.includes(",")) {
    normalized = normalized.replace(",", ".");
  }
  const value = Number.parseFloat(normalized);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Number(value.toFixed(2));
}

function valueToInput(value: number): string {
  if (value <= 0) return "";
  return value.toFixed(2).replace(".", ",");
}

const ERROR_MESSAGES: Record<string, string> = {
  comanda_not_found: "Comanda não encontrada",
  already_closed: "Comanda já foi fechada",
  invalid_amount: "Valor de pagamento inválido",
  amount_mismatch: "Valor do pagamento não corresponde ao total",
  invalid_payment: "Informe ao menos uma forma de pagamento válida",
  unauthorized: "Sessão expirada",
  forbidden: "Sem permissão para fechar comanda",
};

export function FecharComandaCaixaDialog({
  commandId,
  open,
  onOpenChange,
  onClosed,
}: FecharComandaCaixaDialogProps) {
  const detailsQuery = useCommandDetails(open ? commandId : null);
  const closeCommand = useCloseCommand();
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [inputValues, setInputValues] = useState<string[]>([]);
  const [error, setError] = useState("");

  const totalAmount = detailsQuery.data?.total_amount ?? 0;
  const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const remaining = Number((totalAmount - totalPaid).toFixed(2));

  useEffect(() => {
    if (open && detailsQuery.data) {
      setPayments([{ method: "Dinheiro", amount: detailsQuery.data.total_amount }]);
      setInputValues([valueToInput(detailsQuery.data.total_amount)]);
      setError("");
    }
  }, [open, detailsQuery.data]);

  function addPayment() {
    setPayments((current) => [...current, { method: "Dinheiro", amount: 0 }]);
    setInputValues((current) => [...current, ""]);
    setError("");
  }

  function removePayment(index: number) {
    setPayments((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setInputValues((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setError("");
  }

  function updatePaymentMethod(index: number, method: PaymentMethod) {
    setPayments((current) =>
      current.map((payment, itemIndex) => (itemIndex === index ? { ...payment, method } : payment))
    );
    setError("");
  }

  function updatePaymentAmount(index: number, rawValue: string) {
    setInputValues((current) =>
      current.map((value, itemIndex) => (itemIndex === index ? rawValue : value))
    );
    setPayments((current) =>
      current.map((payment, itemIndex) =>
        itemIndex === index ? { ...payment, amount: parseMonetaryInput(rawValue) } : payment
      )
    );
    setError("");
  }

  function fillRemaining(index: number) {
    const others = payments.reduce((sum, payment, itemIndex) => {
      return itemIndex === index ? sum : sum + payment.amount;
    }, 0);
    const value = Math.max(0, Number((totalAmount - others).toFixed(2)));
    setPayments((current) =>
      current.map((payment, itemIndex) => (itemIndex === index ? { ...payment, amount: value } : payment))
    );
    setInputValues((current) =>
      current.map((input, itemIndex) => (itemIndex === index ? valueToInput(value) : input))
    );
    setError("");
  }

  function handleSubmit() {
    if (!commandId) return;
    if (payments.length === 0) {
      setError("Adicione pelo menos uma forma de pagamento.");
      return;
    }
    if (payments.some((payment) => payment.amount <= 0)) {
      setError("Todos os pagamentos devem ter valor maior que zero.");
      return;
    }
    if (totalPaid < totalAmount) {
      setError(`Faltam ${formatCurrency(Math.abs(remaining))} para completar o valor.`);
      return;
    }

    closeCommand.mutate(
      { ticketId: commandId, payload: { payments } },
      {
        onSuccess: () => {
          toast.success("Comanda fechada com sucesso.");
          onClosed();
          onOpenChange(false);
        },
        onError: (mutationError: Error) => {
          setError(ERROR_MESSAGES[mutationError.message] ?? "Erro ao fechar comanda");
          if (mutationError.message === "already_closed") {
            onClosed();
          }
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-[calc(100vw-1rem)] flex-col rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Receipt className="size-5 text-primary" />
            Fechar comanda
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {detailsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
            </div>
          ) : detailsQuery.isError ? (
            <div className="rounded-2xl border border-destructive/20 bg-card p-4">
              <p className="text-sm font-semibold text-destructive">Erro ao carregar comanda</p>
              <Button
                type="button"
                variant="outline"
                className="mt-3 min-h-[44px] rounded-full"
                onClick={() => void detailsQuery.refetch()}
              >
                Tentar novamente
              </Button>
            </div>
          ) : detailsQuery.data ? (
            <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
              <div className="space-y-4">
                <section className="rounded-2xl border border-border/60 bg-background/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Cliente</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">
                    {detailsQuery.data.customer?.name ?? "Cliente não identificado"}
                  </p>
                  {detailsQuery.data.customer?.phone && (
                    <p className="mt-1 text-sm text-muted-foreground">{detailsQuery.data.customer.phone}</p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    Aberta em {formatDateTime(detailsQuery.data.open_time)}
                  </p>
                </section>

                <section className="rounded-2xl border border-border/60 bg-card p-4">
                  <h3 className="text-sm font-semibold text-foreground">Serviços e atendentes</h3>
                  {detailsQuery.data.items.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">Nenhum serviço adicionado.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-border/60">
                      {detailsQuery.data.items.map((item) => (
                        <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{item.service.name}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {item.employee?.name ?? "Atendente não informado"}
                            </p>
                          </div>
                          <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                            {formatCurrency(item.price)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-dashed border-border pt-4">
                    <span className="text-sm font-semibold">Total da comanda</span>
                    <span className="text-lg font-semibold text-primary">{formatCurrency(totalAmount)}</span>
                  </div>
                </section>
              </div>

              <section className="rounded-2xl border border-border/60 bg-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-foreground">Pagamentos</h3>
                  <Button type="button" variant="ghost" className="min-h-[44px] rounded-full" onClick={addPayment}>
                    <Plus className="size-4" />
                    Adicionar
                  </Button>
                </div>

                <div className="mt-4 space-y-3">
                  {payments.map((payment, index) => (
                    <div key={index} className="rounded-2xl border border-border/60 bg-background/40 p-3">
                      <div className="grid gap-2 sm:grid-cols-[1fr_1.2fr_auto]">
                        <select
                          value={payment.method}
                          onChange={(event) => updatePaymentMethod(index, event.target.value as PaymentMethod)}
                          className="min-h-[44px] rounded-full border border-border/80 bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                        >
                          <option value="Dinheiro">Dinheiro</option>
                          <option value="PIX">PIX</option>
                          <option value="Cartão">Cartão</option>
                        </select>
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="0,00"
                            value={inputValues[index] ?? ""}
                            onChange={(event) => updatePaymentAmount(index, event.target.value)}
                            className="min-h-[44px] w-full rounded-full border border-border/80 bg-card px-3 pr-20 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                          />
                          <button
                            type="button"
                            onClick={() => fillRemaining(index)}
                            className="absolute right-1.5 top-1/2 min-h-8 -translate-y-1/2 rounded-full bg-primary/10 px-3 text-xs font-semibold text-primary hover:bg-primary/20"
                          >
                            Restante
                          </button>
                        </div>
                        {payments.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePayment(index)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Remover pagamento"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-2 rounded-2xl border border-border/60 bg-background/40 p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Total pago</span>
                    <span className="font-semibold">{formatCurrency(totalPaid)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Restante</span>
                    <span className={remaining > 0 ? "font-semibold text-destructive" : "font-semibold text-emerald-700"}>
                      {remaining > 0 ? formatCurrency(remaining) : "R$ 0,00"}
                    </span>
                  </div>
                  {remaining < 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Troco</span>
                      <span className="font-semibold text-emerald-700">{formatCurrency(Math.abs(remaining))}</span>
                    </div>
                  )}
                </div>

                {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
              </section>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-card px-5 py-4 shadow-[0_-4px_10px_-4px_rgba(0,0,0,0.05)] sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" className="min-h-[44px] rounded-full" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-[44px] rounded-full"
            disabled={!detailsQuery.data || closeCommand.isPending}
            onClick={handleSubmit}
          >
            {closeCommand.isPending ? "Fechando..." : "Confirmar pagamento"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Verificar lint**

Run:

```bash
npm run lint
```

Expected: sem erros no modal; se o lint reclamar de `key={index}`, trocar para `key={`${payment.method}-${index}`}`.

- [ ] **Step 3: Commit**

```bash
git add features/caixa/components/fechar-comanda-caixa-dialog.tsx
git commit -m "feat(caixa): adiciona modal de fechamento"
```

---

## Task 6: Lista Responsiva de Comandas

**Files:**
- Create: `features/caixa/components/comandas-caixa-list.tsx`
- Modify: `features/caixa/components/caixa-page.tsx`

- [ ] **Step 1: Criar lista de comandas**

Criar `features/caixa/components/comandas-caixa-list.tsx`:

```tsx
"use client";

import { Clock, ReceiptText } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { OpenCommand, OpenCommandsResponse } from "@/features/commands";

import { FecharComandaCaixaDialog } from "./fechar-comanda-caixa-dialog";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function statusLabel(status: string): string {
  if (status === "em_aberto") return "Aberta";
  if (status === "em_atendimento") return "Em atendimento";
  if (status === "aguardando_pagamento") return "Aguardando pagamento";
  return status;
}

interface ComandasCaixaListProps {
  data: OpenCommandsResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onCommandClosed: () => void;
}

function MobileCommandCard({ command, onCloseCommand }: { command: OpenCommand; onCloseCommand: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {command.customer?.name ?? "Cliente não identificado"}
          </p>
          {command.customer?.phone && <p className="mt-0.5 text-xs text-muted-foreground">{command.customer.phone}</p>}
        </div>
        <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          {statusLabel(command.status)}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Clock className="size-4" />
          {formatTime(command.open_time)}
        </div>
        <div className="flex items-center justify-end gap-2 text-muted-foreground">
          <ReceiptText className="size-4" />
          {command.items_count} {command.items_count === 1 ? "item" : "itens"}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-dashed border-border pt-4">
        <span className="text-sm text-muted-foreground">Total</span>
        <span className="text-lg font-semibold text-foreground">{formatCurrency(command.total_amount)}</span>
      </div>

      <Button type="button" className="mt-4 min-h-[44px] w-full rounded-full" onClick={() => onCloseCommand(command.id)}>
        Fechar comanda
      </Button>
    </article>
  );
}

export function ComandasCaixaList({
  data,
  isLoading,
  isError,
  onRetry,
  onCommandClosed,
}: ComandasCaixaListProps) {
  const [selectedCommandId, setSelectedCommandId] = useState<string | null>(null);
  const modalOpen = Boolean(selectedCommandId);

  return (
    <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-col gap-2 border-b border-border/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
        <div>
          <h2 className="text-base font-semibold text-foreground">Comandas abertas</h2>
          <p className="mt-1 text-sm text-muted-foreground">Feche qualquer comanda ativa pelo caixa.</p>
        </div>
        {data && (
          <span className="w-fit rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {data.count} {data.count === 1 ? "aberta" : "abertas"}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 p-5 md:p-6">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <div className="p-5 md:p-6">
          <div className="rounded-2xl border border-destructive/20 bg-card p-4">
            <p className="text-sm font-semibold text-destructive">Erro ao carregar comandas abertas</p>
            <Button type="button" variant="outline" className="mt-3 min-h-[44px] rounded-full" onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        </div>
      ) : !data || data.open_commands.length === 0 ? (
        <div className="p-5 md:p-6">
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-muted/30 px-4 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ReceiptText className="size-5" />
            </span>
            <p className="mt-3 text-sm font-medium text-foreground">Nenhuma comanda aberta no momento</p>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-3 p-5 md:hidden">
            {data.open_commands.map((command) => (
              <MobileCommandCard key={command.id} command={command} onCloseCommand={setSelectedCommandId} />
            ))}
          </div>

          <div className="hidden overflow-hidden md:block">
            <div className="grid grid-cols-[0.7fr_1.6fr_0.7fr_1fr_0.8fr_1fr] gap-4 border-b border-border/60 px-6 py-3 text-xs font-semibold text-muted-foreground">
              <span>Hora</span>
              <span>Cliente</span>
              <span>Itens</span>
              <span>Status</span>
              <span className="text-right">Valor</span>
              <span className="text-right">Ação</span>
            </div>
            <ul className="divide-y divide-border/60">
              {data.open_commands.map((command) => (
                <li key={command.id} className="grid grid-cols-[0.7fr_1.6fr_0.7fr_1fr_0.8fr_1fr] items-center gap-4 px-6 py-4">
                  <span className="text-sm text-muted-foreground">{formatTime(command.open_time)}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {command.customer?.name ?? "Cliente não identificado"}
                    </p>
                    {command.customer?.phone && <p className="truncate text-xs text-muted-foreground">{command.customer.phone}</p>}
                  </div>
                  <span className="text-sm text-muted-foreground">{command.items_count}</span>
                  <span className="w-fit rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                    {statusLabel(command.status)}
                  </span>
                  <span className="text-right text-sm font-semibold tabular-nums text-foreground">{formatCurrency(command.total_amount)}</span>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      className="min-h-[44px] rounded-full"
                      onClick={() => setSelectedCommandId(command.id)}
                    >
                      Fechar comanda
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      <FecharComandaCaixaDialog
        commandId={selectedCommandId}
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open) setSelectedCommandId(null);
        }}
        onClosed={onCommandClosed}
      />
    </section>
  );
}
```

- [ ] **Step 2: Integrar lista na página**

Atualizar `features/caixa/components/caixa-page.tsx`:

```tsx
"use client";

import { useCashierSummaryToday, useOpenCommands } from "@/features/commands";

import { CaixaKpiCards } from "./caixa-kpi-cards";
import { CaixaStatusCard } from "./caixa-status-card";
import { ComandasCaixaList } from "./comandas-caixa-list";
import { ResumoPagamentoCards } from "./resumo-pagamento-cards";

export function CaixaPage() {
  const summaryQuery = useCashierSummaryToday();
  const commandsQuery = useOpenCommands();

  function handleCommandClosed() {
    void summaryQuery.refetch();
    void commandsQuery.refetch();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Caixa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Controle as comandas e os pagamentos do dia.
        </p>
      </div>

      <CaixaStatusCard
        summary={summaryQuery.data}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
        onRetry={() => void summaryQuery.refetch()}
      />

      <CaixaKpiCards summary={summaryQuery.data} isLoading={summaryQuery.isLoading} />

      <ResumoPagamentoCards summary={summaryQuery.data} isLoading={summaryQuery.isLoading} />

      <ComandasCaixaList
        data={commandsQuery.data}
        isLoading={commandsQuery.isLoading}
        isError={commandsQuery.isError}
        onRetry={() => void commandsQuery.refetch()}
        onCommandClosed={handleCommandClosed}
      />
    </div>
  );
}
```

- [ ] **Step 3: Verificar lint**

Run:

```bash
npm run lint
```

Expected: sem erros no módulo `features/caixa`.

- [ ] **Step 4: Commit**

```bash
git add features/caixa/components/caixa-page.tsx features/caixa/components/comandas-caixa-list.tsx
git commit -m "feat(caixa): lista comandas abertas"
```

---

## Task 7: Verificação Final e Ajustes de Responsividade

**Files:**
- Verify: `features/caixa/components/*.tsx`
- Verify: `components/lumy/dashboard-shell.tsx`
- Verify: `app/(dashboard)/caixa/page.tsx`

- [ ] **Step 1: Rodar lint**

Run:

```bash
npm run lint
```

Expected: `eslint` termina sem erros.

- [ ] **Step 2: Rodar build**

Run:

```bash
npm run build
```

Expected: build do Next termina com sucesso.

- [ ] **Step 3: Iniciar dev server**

Run:

```bash
npm run dev
```

Expected: servidor local inicia e informa uma URL, geralmente `http://localhost:3000`.

- [ ] **Step 4: Validar manualmente `/caixa` em desktop**

Abrir `/caixa` em 1024px+.

Expected:

- menu mostra **Caixa** em Operação;
- `/fluxo-caixa` permanece em Financeiro;
- status, KPIs, resumo por pagamento e comandas abertas aparecem;
- botão **Fechar comanda** abre modal;
- modal mostra cliente, serviços, atendentes, total e pagamentos.

- [ ] **Step 5: Validar mobile 320px**

Abrir `/caixa` em viewport 320px.

Expected:

- menu mobile abre por drawer e é acessível;
- cards ficam em uma coluna sem overflow horizontal;
- comandas aparecem como cards;
- botão **Fechar comanda** tem altura mínima de 44px;
- modal ocupa quase a tela inteira, tem conteúdo rolável e rodapé fixo.

- [ ] **Step 6: Validar tablet 768px**

Abrir `/caixa` em viewport 768px.

Expected:

- cards ficam organizados em 2 colunas quando aplicável;
- lista de comandas não causa overflow horizontal;
- modal centralizado com largura confortável.

- [ ] **Step 7: Fazer commit de ajustes finais**

Se houver ajustes de CSS ou responsividade, commitar:

```bash
git add features/caixa components/lumy/dashboard-shell.tsx 'app/(dashboard)/caixa/page.tsx'
git commit -m "fix(caixa): ajusta responsividade operacional"
```

Se não houver ajustes, não criar commit vazio.

## Self-Review

- Cobertura da spec:
  - `/caixa` está coberto nas Tasks 1 e 7.
  - menu Operação está coberto na Task 2.
  - resumo do caixa está coberto nas Tasks 3 e 4.
  - comandas ativas estão cobertas na Task 6.
  - fechamento de qualquer comanda ativa está coberto nas Tasks 5 e 6.
  - Lumy Design System e responsividade estão cobertos em todas as tasks de UI e na Task 7.
  - sangria, suprimento e fechamento formal de caixa não são implementados.
- Placeholder scan:
  - O plano não contém `TBD`, `TODO`, "implementar depois" ou passos sem código quando há alteração de código.
- Consistência de tipos:
  - `PaymentEntry`, `PaymentMethod`, `CashierSummaryTodayResponse`, `OpenCommand`, `OpenCommandsResponse` vêm de `features/commands`.
  - `CaixaMetricCard` e `CaixaTone` vêm de `features/caixa/types.ts`.
  - O modal usa valores em reais, alinhado ao contrato atual de `useCloseCommand`.
