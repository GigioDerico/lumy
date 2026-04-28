"use client";
import { DollarSign, CheckCircle2, RotateCcw, Percent } from "lucide-react";
import type { PagamentosKpis } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(centavos / 100);
}

function KpiCard({ label, value, icon, iconBg }: { label: string; value: string | number; icon: React.ReactNode; iconBg: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={`flex size-9 items-center justify-center rounded-lg ${iconBg}`}>{icon}</span>
      </div>
      <span className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{value}</span>
    </div>
  );
}

export function PagamentosKpiCards({ kpis, isLoading }: { kpis: PagamentosKpis; isLoading?: boolean }) {
  if (isLoading) {
    return <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />)}</div>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard label="Recebido Hoje" value={formatCurrency(kpis.totalRecebidoHoje)} iconBg="bg-emerald-50" icon={<DollarSign className="size-4 text-emerald-600" />} />
      <KpiCard label="Aprovados (Mês)" value={kpis.aprovadosCount} iconBg="bg-primary/10" icon={<CheckCircle2 className="size-4 text-primary" />} />
      <KpiCard label="Estornos (Mês)" value={kpis.estornadosCount} iconBg="bg-orange-50" icon={<RotateCcw className="size-4 text-orange-600" />} />
      <KpiCard label="Taxa de Aprovação" value={`${kpis.taxaAprovacao}%`} iconBg="bg-blue-50" icon={<Percent className="size-4 text-blue-600" />} />
    </div>
  );
}
