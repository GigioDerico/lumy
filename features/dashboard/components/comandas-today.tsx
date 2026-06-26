"use client";

import { startOfDay, endOfDay } from "date-fns";
import { ClipboardList } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { useComandasBoard } from "@/features/comandas/hooks/use-comandas-board";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface StatusCardProps {
  label: string;
  value: string | number;
  colorClass: string;
}

function StatusCard({ label, value, colorClass }: StatusCardProps) {
  return (
    <div className="rounded-xl bg-muted/30 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${colorClass}`}>
        {typeof value === "number" ? value.toLocaleString("pt-BR") : value}
      </p>
    </div>
  );
}

function getTodayPeriod() {
  const now = new Date();
  return {
    start: startOfDay(now),
    end: endOfDay(now),
    label: "hoje" as const,
  };
}

interface ComandasTodayProps {
  showFinancial?: boolean;
}

export function ComandasToday({ showFinancial = false }: ComandasTodayProps) {
  const { data, isLoading } = useComandasBoard(getTodayPeriod());

  const total = data
    ? data.kpis.abertas + data.kpis.emAtendimento + data.kpis.fechadas
    : 0;

  const gridCols = showFinancial ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3";

  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm md:p-6">
      <div className="mb-4 flex items-center gap-2">
        <ClipboardList className="size-4 text-muted-foreground" />
        <p className="text-sm font-semibold">Comandas de hoje</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-[140px] rounded-xl" />
      ) : !data ? null : (
        <div className={`grid ${gridCols} gap-3`}>
          <StatusCard
            label="Abertas"
            value={data.kpis.abertas}
            colorClass="text-blue-600"
          />
          <StatusCard
            label="Em Atendimento"
            value={data.kpis.emAtendimento}
            colorClass="text-amber-600"
          />
          <StatusCard
            label="Fechadas"
            value={data.kpis.fechadas}
            colorClass="text-emerald-700"
          />
          {showFinancial && (
            <StatusCard
              label="Receita das Comandas"
              value={formatCurrency(data.kpis.faturamentoTotal)}
              colorClass="text-violet-600"
            />
          )}
          {!showFinancial && (
            <StatusCard
              label="Total"
              value={total}
              colorClass="text-foreground"
            />
          )}
        </div>
      )}
    </article>
  );
}
