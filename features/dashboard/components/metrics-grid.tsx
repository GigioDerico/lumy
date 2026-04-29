"use client";

import { Calendar, Receipt, Scissors, Users } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

import { useDashboardMetrics } from "../hooks/use-dashboard-metrics";
import { KpiCard } from "./kpi-card";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function MetricsGrid() {
  const { data, isLoading, isError, refetch } = useDashboardMetrics();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[120px] rounded-2xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        Não foi possível carregar as métricas.{" "}
        <button
          onClick={() => refetch()}
          className="font-semibold underline underline-offset-2 hover:no-underline"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!data) return null;

  const cards = [
    {
      title: "Atendimentos",
      value: data.total_sales.toLocaleString("pt-BR"),
      icon: Scissors,
    },
    {
      title: "Receita total",
      value: formatCurrency(data.total_revenue),
      icon: Receipt,
    },
    {
      title: "Receita hoje",
      value: formatCurrency(data.revenue_today),
      icon: Calendar,
    },
    {
      title: "Receita este mês",
      value: formatCurrency(data.revenue_this_month),
      icon: Users,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-4">
      {cards.map((card) => (
        <KpiCard key={card.title} {...card} />
      ))}
    </div>
  );
}
