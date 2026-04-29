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
  isError: boolean;
}

export function ResumoPagamentoCards({
  summary,
  isLoading,
  isError,
}: ResumoPagamentoCardsProps) {
  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm md:p-6">
        <Skeleton className="h-5 w-56 max-w-full rounded-full" />
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-24 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm md:p-6">
        <h2 className="text-base font-semibold text-foreground">
          Resumo por forma de pagamento
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Não foi possível carregar os valores por forma de pagamento no
          momento.
        </p>
      </section>
    );
  }

  const cards: CaixaMetricCard[] = [
    {
      title: "Dinheiro",
      value: formatCurrency(summary?.summary.dinheiro ?? 0),
      helper: "Recebido hoje",
      icon: Banknote,
      tone: "success",
    },
    {
      title: "PIX",
      value: formatCurrency(summary?.summary.pix ?? 0),
      helper: "Recebido hoje",
      icon: Landmark,
      tone: "info",
    },
    {
      title: "Cartão",
      value: formatCurrency(summary?.summary.cartao ?? 0),
      helper: "Crédito e débito",
      icon: CreditCard,
      tone: "default",
    },
    {
      title: "Total do dia",
      value: formatCurrency(summary?.summary.total ?? 0),
      helper: `${summary?.summary.transactions_count ?? 0} transações`,
      icon: WalletCards,
      tone: "success",
    },
  ];

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm md:p-6">
      <h2 className="text-base font-semibold text-foreground">
        Resumo por forma de pagamento
      </h2>
      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-2xl border border-border/60 bg-background/40 p-4"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Icon className="size-4 shrink-0 text-primary/70" />
                <span>{card.title}</span>
              </div>
              <p className="mt-3 text-xl font-semibold tracking-tight text-foreground">
                {card.value}
              </p>
              {card.helper && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {card.helper}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
