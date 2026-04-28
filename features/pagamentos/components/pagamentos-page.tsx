"use client";
import { PagamentosKpiCards } from "./pagamentos-kpi-cards";
import { DistribuicaoFormaPagamento } from "./distribuicao-forma-pagamento";
import { TransacoesTable } from "./transacoes-table";
import { RegistrarPagamentoDialog } from "./registrar-pagamento-dialog";
import { usePagamentosKpis } from "../hooks/use-pagamentos-kpis";

export function PagamentosPage() {
  const { data: kpis, isLoading: kpisLoading } = usePagamentosKpis();
  const emptyKpis = { totalRecebidoHoje: 0, aprovadosCount: 0, estornadosCount: 0, taxaAprovacao: 0, distribuicao: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Pagamentos</h1>
          <p className="mt-1 text-sm text-muted-foreground">Transações e formas de pagamento.</p>
        </div>
        <RegistrarPagamentoDialog />
      </div>
      <PagamentosKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Distribuição por Forma de Pagamento</h2>
        <DistribuicaoFormaPagamento distribuicao={kpis?.distribuicao ?? []} />
      </div>
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Histórico de Transações</h2>
        <TransacoesTable />
      </div>
    </div>
  );
}
