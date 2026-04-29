"use client";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { usePagamentos } from "../hooks/use-pagamentos";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(centavos / 100);
}

function StatusBadge({ status }: { status: string }) {
  if (status === "aprovado") return <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">Aprovado</span>;
  if (status === "estornado") return <span className="inline-flex rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">Estornado</span>;
  return <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">Recusado</span>;
}

export function TransacoesTable() {
  const { data, isLoading } = usePagamentos();

  if (isLoading) {
    return <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />)}</div>;
  }

  if (!data?.pagamentos.length) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma transação encontrada neste período</p>;
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
              <th className="pb-3 pr-4">ID</th>
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Forma</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 pr-4">Comanda</th>
              <th className="pb-3 text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.pagamentos.map((p) => (
              <tr key={p.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">{p.pagNumber}</td>
                <td className="py-3 pr-4 text-muted-foreground">{format(new Date(p.paidAt), "dd MMM yyyy, HH:mm", { locale: ptBR })}</td>
                <td className="py-3 pr-4 text-muted-foreground">{p.paymentMethod}</td>
                <td className="py-3 pr-4"><StatusBadge status={p.status} /></td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {p.vndNumber ? (
                    <span>
                      {p.vndNumber}
                      {p.customerName && <span className="text-foreground font-medium"> — {p.customerName}</span>}
                    </span>
                  ) : "—"}
                </td>
                <td className="py-3 text-right font-semibold text-foreground">{formatCurrency(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {data.pagamentos.map((p) => (
          <div key={p.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{p.pagNumber}</p>
                <p className="font-medium text-foreground">{p.paymentMethod}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{format(new Date(p.paidAt), "dd MMM yyyy, HH:mm", { locale: ptBR })}</p>
              </div>
              <p className="shrink-0 font-semibold text-foreground">{formatCurrency(p.amount)}</p>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <StatusBadge status={p.status} />
              <span className="text-xs text-muted-foreground">
                {p.vndNumber ? (
                  <span>
                    {p.vndNumber}
                    {p.customerName && <span className="text-foreground font-medium"> — {p.customerName}</span>}
                  </span>
                ) : "Avulso"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
