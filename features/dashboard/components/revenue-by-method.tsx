"use client";

import { CreditCard, Banknote, TrendingUp } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

import { useDashboardMetrics } from "../hooks/use-dashboard-metrics";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const methodConfig = [
  { key: "dinheiro", label: "Dinheiro", icon: Banknote },
  { key: "pix", label: "PIX", icon: TrendingUp },
  { key: "cartao", label: "Cartão", icon: CreditCard },
] as const;

export function RevenueByMethod() {
  const { data, isLoading } = useDashboardMetrics();

  const today = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

  if (!isLoading && !data?.can_view_financials) {
    return null;
  }

  return (
    <article className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
      <div className="mb-4">
        <p className="text-sm font-semibold">Receita por forma de pagamento</p>
        <p className="text-xs text-muted-foreground">Hoje, {today}</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-[120px] rounded-xl" />
      ) : (
        <ul className="divide-y divide-border/60">
          {methodConfig.map(({ key, label, icon: Icon }) => (
            <li key={key} className="flex items-center justify-between py-3">
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <Icon className="size-4" />
                {label}
              </span>
              <span className="text-sm font-semibold">
                {data ? formatCurrency(data.revenue_by_payment_method?.[key] ?? 0) : "—"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
