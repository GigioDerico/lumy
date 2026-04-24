"use client";

import { Calendar } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

import { useDashboardMetrics } from "../hooks/use-dashboard-metrics";

interface StatusCardProps {
  label: string;
  value: number;
  colorClass: string;
}

function StatusCard({ label, value, colorClass }: StatusCardProps) {
  return (
    <div className="rounded-xl bg-muted/30 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${colorClass}`}>
        {value.toLocaleString("pt-BR")}
      </p>
    </div>
  );
}

export function AppointmentsSummary() {
  const { data, isLoading } = useDashboardMetrics();

  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm md:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Calendar className="size-4 text-muted-foreground" />
        <p className="text-sm font-semibold">Agendamentos de hoje</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-[140px] rounded-xl" />
      ) : !data ? null : (
        <div className="grid grid-cols-2 gap-3">
          <StatusCard
            label="Total"
            value={data.today_appointments.total}
            colorClass="text-foreground"
          />
          <StatusCard
            label="Confirmados"
            value={data.today_appointments.confirmed}
            colorClass="text-primary"
          />
          <StatusCard
            label="Pendentes"
            value={data.today_appointments.pending}
            colorClass="text-amber-600"
          />
          <StatusCard
            label="Finalizados"
            value={data.today_appointments.completed}
            colorClass="text-emerald-700"
          />
        </div>
      )}
    </article>
  );
}
