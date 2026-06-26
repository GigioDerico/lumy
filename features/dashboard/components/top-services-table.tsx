"use client";

import { Scissors } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

import { useDashboardMetrics } from "../hooks/use-dashboard-metrics";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Estilo de medalha para os 3 primeiros (ouro / prata / bronze); demais usam o tom padrão.
const RANK_MEDALS = [
  { className: "bg-amber-100 text-amber-700 ring-1 ring-amber-300", label: "Ouro" },
  { className: "bg-slate-100 text-slate-600 ring-1 ring-slate-300", label: "Prata" },
  { className: "bg-orange-100 text-orange-700 ring-1 ring-orange-300", label: "Bronze" },
] as const;

function rankBadge(index: number) {
  return RANK_MEDALS[index] ?? { className: "bg-primary/10 text-primary", label: `${index + 1}º` };
}

const TOP_LIMIT = 5;

export function TopServicesTable() {
  const { data, isLoading } = useDashboardMetrics();
  const canViewFinancials = Boolean(data?.can_view_financials);
  const topServices = (data?.top_services ?? []).slice(0, TOP_LIMIT);

  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm md:p-6">
      <div className="mb-4">
        <p className="text-sm font-semibold">Serviços mais populares</p>
        <p className="text-xs text-muted-foreground">Top 5 dos últimos 90 dias</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-[240px] rounded-xl" />
      ) : !data || topServices.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border/50 py-10 text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Scissors className="size-5" />
          </span>
          <p className="text-sm">Nenhum serviço registrado</p>
        </div>
      ) : (
        <>
          {/* Mobile: cards */}
          <ul className="space-y-2 md:hidden">
            {topServices.map((service, index) => (
              <li
                key={service.id}
                className="flex items-center justify-between rounded-xl bg-muted/40 px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    title={rankBadge(index).label}
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${rankBadge(index).className}`}
                  >
                    {index + 1}
                  </span>
                  <p className="truncate text-sm font-medium">{service.name}</p>
                </div>
                <div className="ml-3 shrink-0 text-right">
                  {canViewFinancials ? (
                    <p className="text-sm font-semibold tabular-nums">
                      {formatCurrency(service.revenue ?? 0)}
                    </p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {service.count.toLocaleString("pt-BR")} atend.
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet+: tabela */}
          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="border-b border-border/60 text-xs text-muted-foreground">
                <th className="pb-2 text-left font-medium">Serviço</th>
                <th className="pb-2 text-right font-medium">Atendimentos</th>
                {canViewFinancials ? (
                  <th className="pb-2 text-right font-medium">Receita</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {topServices.map((service, index) => (
                <tr
                  key={service.id}
                  className="border-b border-border/60 last:border-0 hover:bg-muted/50"
                >
                  <td className="py-3 font-medium">
                    <span className="flex items-center gap-3">
                      <span
                        title={rankBadge(index).label}
                        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${rankBadge(index).className}`}
                      >
                        {index + 1}
                      </span>
                      {service.name}
                    </span>
                  </td>
                  <td className="py-3 text-right tabular-nums text-muted-foreground">
                    {service.count.toLocaleString("pt-BR")}
                  </td>
                  {canViewFinancials ? (
                    <td className="py-3 text-right tabular-nums">
                      {formatCurrency(service.revenue ?? 0)}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </article>
  );
}
