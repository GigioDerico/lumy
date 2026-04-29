// features/fluxo-caixa/components/fluxo-caixa-kpi-cards.tsx
"use client";

import { TrendingUp, TrendingDown, ArrowLeftRight, Percent } from "lucide-react";

import type { FluxoCaixaKpis } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface KpiCardProps {
  label:   string;
  value:   string;
  iconBg:  string;
  icon:    React.ReactNode;
  valueColor?: string;
}

function KpiCard({ label, value, iconBg, icon, valueColor }: KpiCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={`flex size-9 items-center justify-center rounded-lg ${iconBg}`}>
          {icon}
        </span>
      </div>
      <span className={`text-2xl font-bold tracking-tight sm:text-3xl ${valueColor ?? "text-foreground"}`}>
        {value}
      </span>
    </div>
  );
}

interface FluxoCaixaKpiCardsProps {
  kpis:      FluxoCaixaKpis;
  isLoading?: boolean;
}

export function FluxoCaixaKpiCards({ kpis, isLoading }: FluxoCaixaKpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  const margemColor = kpis.margem >= 0 ? "text-emerald-600" : "text-red-600";
  const saldoColor  = kpis.saldo  >= 0 ? "text-foreground"  : "text-red-600";

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard
        label="Saldo (Período)"
        value={formatCurrency(kpis.saldo)}
        valueColor={saldoColor}
        iconBg="bg-violet-50"
        icon={<ArrowLeftRight className="size-4 text-violet-600" />}
      />
      <KpiCard
        label="Entradas"
        value={formatCurrency(kpis.entradas)}
        valueColor="text-emerald-600"
        iconBg="bg-emerald-50"
        icon={<TrendingUp className="size-4 text-emerald-600" />}
      />
      <KpiCard
        label="Saídas"
        value={formatCurrency(kpis.saidas)}
        valueColor="text-red-600"
        iconBg="bg-red-50"
        icon={<TrendingDown className="size-4 text-red-600" />}
      />
      <KpiCard
        label="Margem"
        value={`${kpis.margem.toFixed(1)}%`}
        valueColor={margemColor}
        iconBg="bg-sky-50"
        icon={<Percent className="size-4 text-sky-600" />}
      />
    </div>
  );
}
