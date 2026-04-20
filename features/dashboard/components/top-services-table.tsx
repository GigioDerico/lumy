"use client";

import { Scissors } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

import { useDashboardMetrics } from "../hooks/use-dashboard-metrics";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function TopServicesTable() {
  const { data, isLoading } = useDashboardMetrics();

  return (
    <article className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
      <div className="mb-4">
        <p className="text-sm font-semibold">Serviços mais populares</p>
        <p className="text-xs text-muted-foreground">Top 10 por atendimentos</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-[240px] rounded-xl" />
      ) : !data || data.top_services.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 py-10 text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Scissors className="size-5" />
          </span>
          <p className="text-sm">Nenhum serviço registrado</p>
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 text-xs text-muted-foreground">
              <th className="pb-2 text-left font-medium">Serviço</th>
              <th className="pb-2 text-right font-medium">Atendimentos</th>
              <th className="pb-2 text-right font-medium">Receita</th>
            </tr>
          </thead>
          <tbody>
            {data.top_services.map((service) => (
              <tr
                key={service.id}
                className="border-b border-border/60 last:border-0 hover:bg-muted/50"
              >
                <td className="py-3 font-medium">{service.name}</td>
                <td className="py-3 text-right tabular-nums text-muted-foreground">
                  {service.count.toLocaleString("pt-BR")}
                </td>
                <td className="py-3 text-right tabular-nums">
                  {formatCurrency(service.revenue)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </article>
  );
}
