"use client";

import { ClipboardList, Users, CheckCircle, DollarSign, TrendingUp, TrendingDown } from "lucide-react";

import type { ComandasKpis } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

function faturamentoDelta(atual: number, anterior: number): { percent: number; up: boolean } | null {
  if (anterior === 0) return null;
  const percent = ((atual - anterior) / anterior) * 100;
  return { percent: Math.abs(percent), up: percent >= 0 };
}

interface KpiCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
  delta?: React.ReactNode;
}

function KpiCard({ label, value, icon, iconBg, delta }: KpiCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={`flex size-9 items-center justify-center rounded-lg ${iconBg}`}>
          {icon}
        </span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{value}</span>
        {delta}
      </div>
    </div>
  );
}

interface KpiCardsProps {
  kpis: ComandasKpis;
  faturamentoSemana: number;
  isLoading?: boolean;
  viewerRole?: "admin" | "professional" | "receptionist";
}

export function KpiCards({ kpis, faturamentoSemana, isLoading, viewerRole }: KpiCardsProps) {
  const showFinancial = viewerRole !== "receptionist" && viewerRole !== "professional";
  const cardCount = showFinancial ? 5 : 3;

  if (isLoading) {
    return (
      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${showFinancial ? "lg:grid-cols-5" : "lg:grid-cols-3"}`}>
        {Array.from({ length: cardCount }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  const delta = faturamentoDelta(kpis.faturamento, kpis.faturamentoAnterior);

  return (
    <div className={`grid grid-cols-2 gap-4 ${showFinancial ? "sm:grid-cols-3 lg:grid-cols-5" : "sm:grid-cols-3"}`}>
      <KpiCard
        label="Comandas Abertas"
        value={kpis.abertas}
        iconBg="bg-blue-50"
        icon={<ClipboardList className="size-4 text-blue-600" />}
      />
      <KpiCard
        label="Em Atendimento"
        value={kpis.emAtendimento}
        iconBg="bg-amber-50"
        icon={<Users className="size-4 text-amber-600" />}
      />
      <KpiCard
        label="Fechadas"
        value={kpis.fechadas}
        iconBg="bg-emerald-50"
        icon={<CheckCircle className="size-4 text-emerald-600" />}
      />
      {showFinancial && (
        <>
          <KpiCard
            label="Receita da Semana"
            value={formatCurrency(faturamentoSemana)}
            iconBg="bg-violet-50"
            icon={<TrendingUp className="size-4 text-violet-600" />}
          />
          <KpiCard
            label="Receita Total"
            value={formatCurrency(kpis.faturamento)}
            iconBg="bg-primary/10"
            icon={<DollarSign className="size-4 text-primary" />}
            delta={
              delta && (
                <span
                  className={`flex items-center gap-0.5 text-xs font-medium ${delta.up ? "text-emerald-600" : "text-red-500"}`}
                >
                  {delta.up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                  {delta.percent.toFixed(1)}% vs. anterior
                </span>
              )
            }
          />
        </>
      )}
    </div>
  );
}
