"use client";
import { TrendingUp, BarChart3, ShoppingBag, Users } from "lucide-react";
import type { VendasKpis } from "../types";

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

export function VendasKpiCards({ kpis, isLoading }: { kpis: VendasKpis; isLoading?: boolean }) {
  if (isLoading) {
    return <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />)}</div>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard label="Vendas Hoje" value={formatCurrency(kpis.vendasHoje)} iconBg="bg-emerald-50" icon={<TrendingUp className="size-4 text-emerald-600" />} />
      <KpiCard label="Ticket Médio" value={formatCurrency(kpis.ticketMedio)} iconBg="bg-primary/10" icon={<BarChart3 className="size-4 text-primary" />} />
      <KpiCard label="Total em Vendas" value={formatCurrency(kpis.valorTotal)} iconBg="bg-blue-50" icon={<ShoppingBag className="size-4 text-blue-600" />} />
      <KpiCard label="Clientes Atendidos" value={kpis.clientesAtendidos} iconBg="bg-amber-50" icon={<Users className="size-4 text-amber-600" />} />
    </div>
  );
}
