"use client";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { MarcarPagoButton } from "./marcar-pago-button";
import { useDespesas } from "../hooks/use-despesas";
import type { DespesaFilter } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function StatusBadge({
  paidAt,
  dueDate,
}: {
  paidAt: string | null;
  dueDate: string;
}) {
  if (paidAt) {
    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
        Pago
      </span>
    );
  }
  const overdue = new Date(dueDate) < new Date(new Date().toDateString());
  return overdue ? (
    <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
      Vencida
    </span>
  ) : (
    <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
      Pendente
    </span>
  );
}

interface RegistroDespesasTableProps {
  filter: DespesaFilter;
}

export function RegistroDespesasTable({ filter }: RegistroDespesasTableProps) {
  const { data, isLoading } = useDespesas(filter);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (!data?.despesas.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nenhuma despesa encontrada
      </p>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
              <th className="pb-3 pr-4">ID</th>
              <th className="pb-3 pr-4">Descrição</th>
              <th className="pb-3 pr-4">Categoria</th>
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Vencimento</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 text-right">Valor</th>
              <th className="pb-3 pl-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.despesas.map((d) => (
              <tr key={d.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">
                  {d.dspNumber}
                </td>
                <td className="py-3 pr-4 font-medium text-foreground">
                  {d.description}
                </td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {d.category}
                </td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {format(new Date(d.createdAt), "dd MMM", { locale: ptBR })}
                </td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {format(new Date(d.dueDate + "T00:00:00"), "dd MMM", {
                    locale: ptBR,
                  })}
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge paidAt={d.paidAt} dueDate={d.dueDate} />
                </td>
                <td className="py-3 text-right font-semibold text-red-600">
                  {formatCurrency(d.amount)}
                </td>
                <td className="py-3 pl-4">
                  <MarcarPagoButton despesaId={d.id} isPaid={!!d.paidAt} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {data.despesas.map((d) => (
          <div
            key={d.id}
            className="rounded-xl border border-border bg-card p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{d.dspNumber}</p>
                <p className="font-medium text-foreground">{d.description}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {d.category}
                </p>
              </div>
              <p className="shrink-0 font-semibold text-red-600">
                {formatCurrency(d.amount)}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <StatusBadge paidAt={d.paidAt} dueDate={d.dueDate} />
                <span className="text-xs text-muted-foreground">
                  Vence{" "}
                  {format(new Date(d.dueDate + "T00:00:00"), "dd MMM", {
                    locale: ptBR,
                  })}
                </span>
              </div>
              <MarcarPagoButton despesaId={d.id} isPaid={!!d.paidAt} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
