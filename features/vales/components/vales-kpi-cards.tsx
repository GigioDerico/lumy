"use client";

import { Wallet, DollarSign, Users, CheckCircle2 } from "lucide-react";

import type { ValesKpis } from "../types";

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

interface ValesKpiCardsProps {
  kpis: ValesKpis;
  isLoading?: boolean;
}

export function ValesKpiCards({ kpis, isLoading }: ValesKpiCardsProps) {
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
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <KpiCard
        label="Vales Ativos"
        value={formatCurrency(kpis.ativosTotal)}
        iconBg="bg-amber-50"
        icon={<Wallet className="size-4 text-amber-600" />}
      />
      <KpiCard
        label="Total Concedido (Mês)"
        value={formatCurrency(kpis.totalConcedido)}
        iconBg="bg-primary/10"
        icon={<DollarSign className="size-4 text-primary" />}
      />
      <KpiCard
        label="Colaboradores com Vale"
        value={kpis.colaboradoresCount}
        iconBg="bg-blue-50"
        icon={<Users className="size-4 text-blue-600" />}
      />
      <KpiCard
        label="Taxa de Quitação"
        value={`${kpis.taxaQuitacao}%`}
        iconBg="bg-emerald-50"
        icon={<CheckCircle2 className="size-4 text-emerald-600" />}
      />
    </div>
  );
}
