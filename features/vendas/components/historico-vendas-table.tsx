"use client";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useVendas } from "../hooks/use-vendas";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(centavos / 100);
}

export function HistoricoVendasTable() {
  const { data, isLoading } = useVendas();

  if (isLoading) {
    return <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />)}</div>;
  }

  if (!data?.vendas.length) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma venda encontrada neste período</p>;
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
              <th className="pb-3 pr-4">ID</th>
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Cliente</th>
              <th className="pb-3 text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.vendas.map((v) => (
              <tr key={v.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">{v.vndNumber}</td>
                <td className="py-3 pr-4 text-muted-foreground">{format(new Date(v.closeTime), "dd MMM yyyy, HH:mm", { locale: ptBR })}</td>
                <td className="py-3 pr-4 font-medium text-foreground">{v.customerName ?? "—"}</td>
                <td className="py-3 text-right font-semibold text-foreground">{formatCurrency(v.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {data.vendas.map((v) => (
          <div key={v.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{v.vndNumber}</p>
                <p className="font-medium text-foreground">{v.customerName ?? "—"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{format(new Date(v.closeTime), "dd MMM yyyy, HH:mm", { locale: ptBR })}</p>
              </div>
              <p className="shrink-0 font-semibold text-foreground">{formatCurrency(v.totalAmount)}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
