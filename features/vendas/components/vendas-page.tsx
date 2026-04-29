"use client";
import { VendasKpiCards } from "./vendas-kpi-cards";
import { HistoricoVendasTable } from "./historico-vendas-table";
import { ExportarButton } from "./exportar-button";
import { useVendasKpis } from "../hooks/use-vendas-kpis";

export function VendasPage() {
  const { data: kpis, isLoading: kpisLoading } = useVendasKpis();
  const emptyKpis = { vendasHoje: 0, ticketMedio: 0, totalVendas: 0, valorTotal: 0, clientesAtendidos: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Vendas</h1>
          <p className="mt-1 text-sm text-muted-foreground">Histórico de comandas finalizadas e faturamento.</p>
        </div>
        <ExportarButton />
      </div>
      <VendasKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Histórico de Vendas</h2>
        <HistoricoVendasTable />
      </div>
    </div>
  );
}
