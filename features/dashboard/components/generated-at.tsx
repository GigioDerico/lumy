"use client";

import { useDashboardMetrics } from "../hooks/use-dashboard-metrics";

export function GeneratedAt() {
  const { data, isLoading, isError } = useDashboardMetrics();

  if (isLoading || isError || !data) return null;

  const time = new Date(data.generated_at).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

  return (
    <p className="text-center text-xs text-muted-foreground">
      Atualizado às {time}
    </p>
  );
}
