"use client";

import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { QuitarValeDialog } from "./quitar-vale-dialog";
import { ReviewValeDialog } from "./review-vale-dialog";
import { useVales } from "../hooks/use-vales";
import type { Vale } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function StatusBadge({ status }: { status: string }) {
  if (status === "quitado") {
    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
        Quitado
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
        Pendente
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
        Reprovado
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
      Aprovado
    </span>
  );
}

function ValeActions({ vale }: { vale: Vale }) {
  const [quitarOpen, setQuitarOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  if (vale.status === "pending") {
    return (
      <>
        <button
          type="button"
          onClick={() => setReviewOpen(true)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100"
        >
          Revisar
        </button>
        <ReviewValeDialog vale={vale} open={reviewOpen} onOpenChange={setReviewOpen} />
      </>
    );
  }

  if (vale.status === "approved") {
    return (
      <>
        <button
          type="button"
          onClick={() => setQuitarOpen(true)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          Quitar
        </button>
        <QuitarValeDialog vale={vale} open={quitarOpen} onOpenChange={setQuitarOpen} />
      </>
    );
  }

  return null;
}

export function HistoricoValesTable() {
  const { data, isLoading } = useVales();

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (!data?.vales.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nenhum vale encontrado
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
              <th className="pb-3 pr-4">Profissional</th>
              <th className="pb-3 pr-4">Motivo</th>
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Vencimento</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 text-right">Valor</th>
              <th className="pb-3 pl-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.vales.map((v) => (
              <tr key={v.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">
                  VLE-{String(v.publicId).padStart(3, "0")}
                </td>
                <td className="py-3 pr-4 font-medium text-foreground">{v.employeeName ?? "—"}</td>
                <td className="py-3 pr-4 text-muted-foreground">{v.reason ?? "—"}</td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {format(new Date(v.requestedAt), "dd MMM", { locale: ptBR })}
                </td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {v.dueDate
                    ? format(new Date(v.dueDate + "T00:00:00"), "dd MMM", { locale: ptBR })
                    : "—"}
                </td>
                <td className="py-3 pr-4"><StatusBadge status={v.status} /></td>
                <td className="py-3 text-right font-semibold text-foreground">
                  {formatCurrency(v.amount)}
                </td>
                <td className="py-3 pl-4"><ValeActions vale={v} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {data.vales.map((v) => (
          <div key={v.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">VLE-{String(v.publicId).padStart(3, "0")}</p>
                <p className="font-medium text-foreground">{v.employeeName ?? "—"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{v.reason ?? "—"}</p>
              </div>
              <p className="shrink-0 font-semibold text-foreground">{formatCurrency(v.amount)}</p>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <StatusBadge status={v.status} />
              <ValeActions vale={v} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
