"use client";

import { useCashierSummaryToday, useOpenCommands } from "@/features/commands";

import { CaixaKpiCards } from "./caixa-kpi-cards";
import { CaixaStatusCard } from "./caixa-status-card";
import { ComandasCaixaList } from "./comandas-caixa-list";
import { ResumoPagamentoCards } from "./resumo-pagamento-cards";

export function CaixaPage() {
  const summaryQuery = useCashierSummaryToday();
  const commandsQuery = useOpenCommands();

  function handleCommandClosed() {
    void summaryQuery.refetch();
    void commandsQuery.refetch();
  }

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

      <ComandasCaixaList
        data={commandsQuery.data}
        isLoading={commandsQuery.isLoading}
        isError={commandsQuery.isError}
        onRetry={() => void commandsQuery.refetch()}
        onCommandClosed={handleCommandClosed}
      />
    </div>
  );
}
