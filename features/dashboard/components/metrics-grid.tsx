"use client";

import { Calendar, CheckCircle2, Clock, Receipt, Scissors, Users } from "lucide-react";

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

  const cards = data.can_view_financials
    ? [
        {
          title: "Atendimentos",
          value: data.total_sales.toLocaleString("pt-BR"),
          icon: Scissors,
        },
        {
          title: "Receita do mês",
          value: formatCurrency(data.revenue_this_month ?? 0),
          icon: Receipt,
        },
        {
          title: "Receita hoje",
          value: formatCurrency(data.revenue_today ?? 0),
          icon: Calendar,
        },
        {
          title: "Receita da semana",
          value: formatCurrency(data.revenue_this_week ?? 0),
          icon: Users,
        },
      ]
    : [
        {
          title: "Agendamentos hoje",
          value: data.today_appointments.total.toLocaleString("pt-BR"),
          icon: Calendar,
        },
        {
          title: "Confirmados",
          value: data.today_appointments.confirmed.toLocaleString("pt-BR"),
          icon: CheckCircle2,
        },
        {
          title: "Pendentes",
          value: data.today_appointments.pending.toLocaleString("pt-BR"),
          icon: Clock,
        },
        {
          title: "Clientes",
          value: data.total_customers.toLocaleString("pt-BR"),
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
