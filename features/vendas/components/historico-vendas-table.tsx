"use client";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Venda } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(centavos / 100);
}

function PaymentBadge({ method }: { method: string | null }) {
  if (!method) return <span className="text-muted-foreground">—</span>;
  const normalized = method.toLowerCase();
  const styles =
    normalized === "pix" ? "bg-emerald-50 text-emerald-700" :
    normalized === "cartão" || normalized === "cartao" ? "bg-blue-50 text-blue-700" :
    "bg-gray-100 text-gray-600";
  return <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${styles}`}>{method}</span>;
}

interface HistoricoVendasTableProps {
  vendas: Venda[];
  isLoading: boolean;
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function HistoricoVendasTable({ vendas, isLoading, total, page, pageSize, onPageChange }: HistoricoVendasTableProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (isLoading) {
    return <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />)}</div>;
  }

  if (!vendas.length) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma venda encontrada neste período</p>;
  }

  return (
    <div className="space-y-4">
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
              <th className="pb-3 pr-4">ID</th>
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Cliente</th>
              <th className="pb-3 pr-4">Funcionário</th>
              <th className="pb-3 pr-4">Pagamento</th>
              <th className="pb-3 text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {vendas.map((v) => (
              <tr key={v.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">{v.vndNumber}</td>
                <td className="py-3 pr-4 text-muted-foreground">{format(new Date(v.closeTime), "dd MMM yyyy, HH:mm", { locale: ptBR })}</td>
                <td className="py-3 pr-4 font-medium text-foreground">{v.customerName ?? "—"}</td>
                <td className="py-3 pr-4 text-muted-foreground">{v.employeeNames.length > 0 ? v.employeeNames.join(", ") : "—"}</td>
                <td className="py-3 pr-4"><PaymentBadge method={v.paymentMethod} /></td>
                <td className="py-3 text-right font-semibold text-foreground">{formatCurrency(v.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {vendas.map((v) => (
          <div key={v.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">{v.vndNumber}</p>
                <p className="font-medium text-foreground">{v.customerName ?? "—"}</p>
                {v.employeeNames.length > 0 && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{v.employeeNames.join(", ")}</p>
                )}
                <p className="mt-0.5 text-xs text-muted-foreground">{format(new Date(v.closeTime), "dd MMM yyyy, HH:mm", { locale: ptBR })}</p>
                <div className="mt-1"><PaymentBadge method={v.paymentMethod} /></div>
              </div>
              <p className="shrink-0 font-semibold text-foreground">{formatCurrency(v.totalAmount)}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, total)} de {total} vendas
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-border text-sm transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
              aria-label="Página anterior"
            >
              <ChevronLeft className="size-4" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
              .reduce<(number | "…")[]>((acc, p, idx, arr) => {
                if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("…");
                acc.push(p);
                return acc;
              }, [])
              .map((p, idx) =>
                p === "…" ? (
                  <span key={`ellipsis-${idx}`} className="px-1 text-xs text-muted-foreground">…</span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onPageChange(p as number)}
                    className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border text-xs font-medium transition-colors ${
                      p === page
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    {p}
                  </button>
                )
              )}
            <button
              type="button"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-border text-sm transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
              aria-label="Próxima página"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
