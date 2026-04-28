"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  CreditCard,
  ReceiptText,
} from "lucide-react";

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
  isError: boolean;
}

export function CaixaKpiCards({
  summary,
  isLoading,
  isError,
}: CaixaKpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-32 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm md:p-6">
        <p className="text-sm font-semibold text-foreground">
          Indicadores indisponíveis
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Não foi possível carregar os valores do caixa no momento.
        </p>
      </section>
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
          <section
            key={card.title}
            className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-muted-foreground">
                {card.title}
              </p>
              <span
                className={`flex size-9 items-center justify-center rounded-full ${toneClassName(card.tone)}`}
              >
                <Icon className="size-4" />
              </span>
            </div>
            <p className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
              {card.value}
            </p>
            {card.helper && (
              <p className="mt-1 text-xs text-muted-foreground">
                {card.helper}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
