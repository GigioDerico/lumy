"use client";

import { Receipt, TrendingDown, Clock, AlertCircle } from "lucide-react";

import type { DespesasKpis } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface KpiCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
}

function KpiCard({ label, value, icon, iconBg }: KpiCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={`flex size-9 items-center justify-center rounded-lg ${iconBg}`}>
          {icon}
        </span>
      </div>
      <span className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{value}</span>
    </div>
  );
}

interface DespesasKpiCardsProps {
  kpis: DespesasKpis;
  isLoading?: boolean;
}

export function DespesasKpiCards({ kpis, isLoading }: DespesasKpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard
        label="Total (Mês)"
        value={formatCurrency(kpis.total)}
        iconBg="bg-red-50"
        icon={<Receipt className="size-4 text-red-600" />}
      />
      <KpiCard
        label="Despesas Pagas"
        value={formatCurrency(kpis.pagas)}
        iconBg="bg-emerald-50"
        icon={<TrendingDown className="size-4 text-emerald-600" />}
      />
      <KpiCard
        label="Despesas Pendentes"
        value={formatCurrency(kpis.pendentes)}
        iconBg="bg-amber-50"
        icon={<Clock className="size-4 text-amber-600" />}
      />
      <KpiCard
        label="Vencidas"
        value={kpis.vencidas}
        iconBg="bg-red-50"
        icon={<AlertCircle className="size-4 text-red-600" />}
      />
    </div>
  );
}
