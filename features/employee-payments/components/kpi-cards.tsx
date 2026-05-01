"use client";

import { CreditCard, TrendingDown, Wallet } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "../lib/format-currency";

interface KpiCardsProps {
  valesEmAberto: number;
  comissaoPeriodo: number;
  totalEmAberto: number;
  isLoading: boolean;
}

export function KpiCards({ valesEmAberto, comissaoPeriodo, totalEmAberto, isLoading }: KpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const cards = [
    { title: "Vales em Aberto", value: formatCurrency(valesEmAberto), icon: TrendingDown, tone: "text-amber-600 bg-amber-500/10" },
    { title: "Comissao Periodo", value: formatCurrency(comissaoPeriodo), icon: CreditCard, tone: "text-emerald-600 bg-emerald-500/10" },
    { title: "Total em Aberto", value: formatCurrency(totalEmAberto), icon: Wallet, tone: "text-blue-600 bg-blue-500/10" },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <section key={card.title} className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-muted-foreground">{card.title}</p>
              <span className={`flex size-9 items-center justify-center rounded-full ${card.tone}`}>
                <Icon className="size-4" />
              </span>
            </div>
            <p className="mt-5 text-2xl font-semibold tracking-tight text-foreground">{card.value}</p>
          </section>
        );
      })}
    </div>
  );
}
