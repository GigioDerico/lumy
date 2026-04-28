"use client";

import { useCashierSummaryToday } from "@/features/commands";

import { CaixaKpiCards } from "./caixa-kpi-cards";
import { CaixaStatusCard } from "./caixa-status-card";
import { ResumoPagamentoCards } from "./resumo-pagamento-cards";

export function CaixaPage() {
  const summaryQuery = useCashierSummaryToday();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Caixa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Controle as comandas e os pagamentos do dia.
        </p>
      </div>

      <CaixaStatusCard
        summary={summaryQuery.data}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
        onRetry={() => void summaryQuery.refetch()}
      />

      <CaixaKpiCards
        summary={summaryQuery.data}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
      />

      <ResumoPagamentoCards
        summary={summaryQuery.data}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
      />
    </div>
  );
}
