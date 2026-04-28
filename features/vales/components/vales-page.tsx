"use client";

import { ValesKpiCards } from "./vales-kpi-cards";
import { ResumoPorProfissional } from "./resumo-por-profissional";
import { HistoricoValesTable } from "./historico-vales-table";
import { NovoValeDialog } from "./novo-vale-dialog";
import { useValesKpis } from "../hooks/use-vales-kpis";
import { useVales, useResumoColaboradores } from "../hooks/use-vales";

export function ValesPage() {
  const { data: kpis, isLoading: kpisLoading } = useValesKpis();
  const { data: valesData } = useVales();
  const resumo = useResumoColaboradores(valesData?.vales ?? []);

  const emptyKpis = { ativosTotal: 0, totalConcedido: 0, colaboradoresCount: 0, taxaQuitacao: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Vales</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gerencie adiantamentos e vales de colaboradores.
          </p>
        </div>
        <NovoValeDialog />
      </div>

      <ValesKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Resumo por Profissional</h2>
        <ResumoPorProfissional resumo={resumo} />
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Histórico de Vales</h2>
        <HistoricoValesTable />
      </div>
    </div>
  );
}
