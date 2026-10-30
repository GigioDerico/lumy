"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronRight } from "lucide-react";

import type { ComandasBoard, ComandaCard as ComandaCardType, ComandaKanbanStatus } from "../types";
import { ComandaDetailDialog } from "./comanda-detail-dialog";
import { FecharComandaDialog } from "./fechar-comanda-dialog";
import { useUpdateComandaStatus } from "../hooks/use-update-comanda-status";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    centavos / 100
  );
}

const STATUS_LABEL: Record<ComandaKanbanStatus, string> = {
  em_aberto: "Aberta",
  em_atendimento: "Em Atendimento",
  finalizada: "Fechada",
};

const STATUS_COLOR: Record<ComandaKanbanStatus, string> = {
  em_aberto: "bg-blue-100 text-blue-700",
  em_atendimento: "bg-amber-100 text-amber-700",
  finalizada: "bg-emerald-100 text-emerald-700",
};

const NEXT_STATUS: Record<ComandaKanbanStatus, ComandaKanbanStatus | null> = {
  em_aberto: "em_atendimento",
  em_atendimento: "finalizada",
  finalizada: null,
};

const NEXT_LABEL: Record<ComandaKanbanStatus, string> = {
  em_aberto: "Iniciar",
  em_atendimento: "Fechar",
  finalizada: "",
};

function ListRow({
  comanda,
  onClick,
  onRequestPayment,
}: {
  comanda: ComandaCardType;
  onClick: () => void;
  onRequestPayment: (id: string, total: number) => void;
}) {
  const updateStatus = useUpdateComandaStatus();
  const nextStatus = NEXT_STATUS[comanda.status];
  const displayTime = comanda.scheduledTime ?? comanda.openTime;

  function handleAdvance(e: React.MouseEvent) {
    e.stopPropagation();
    if (!nextStatus) return;
    if (nextStatus === "finalizada") {
      onRequestPayment(comanda.id, comanda.totalAmount);
      return;
    }
    updateStatus.mutate({ comandaId: comanda.id, status: nextStatus });
  }

  return (
    <tr
      className="cursor-pointer border-b border-border hover:bg-muted/40 transition-colors"
      onClick={onClick}
    >
      <td className="py-1.5 pl-4 pr-2 font-mono text-xs text-muted-foreground whitespace-nowrap">
        {comanda.cmdNumber}
      </td>
      <td className="px-2 py-1.5 text-sm font-medium text-foreground truncate max-w-[160px]">
        {comanda.customerName ?? "—"}
      </td>
      <td className="hidden px-2 py-1.5 text-sm text-muted-foreground sm:table-cell truncate max-w-[180px]">
        {comanda.services.length > 0 ? comanda.services.join(", ") : "—"}
      </td>
      <td className="hidden px-2 py-1.5 text-sm text-muted-foreground md:table-cell whitespace-nowrap">
        {format(parseISO(displayTime), "dd/MM HH:mm", { locale: ptBR })}
      </td>
      <td className="px-2 py-1.5 text-right text-sm font-semibold text-primary whitespace-nowrap">
        {formatCurrency(comanda.totalAmount)}
      </td>
      <td className="px-2 py-1.5">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_COLOR[comanda.status]}`}
        >
          {STATUS_LABEL[comanda.status]}
        </span>
      </td>
      <td className="py-1.5 pl-2 pr-4">
        {nextStatus && (
          <button
            type="button"
            onClick={handleAdvance}
            disabled={updateStatus.isPending}
            className="flex items-center gap-0.5 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/20 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {updateStatus.isPending ? "..." : NEXT_LABEL[comanda.status]}
            <ChevronRight className="size-3" />
          </button>
        )}
      </td>
    </tr>
  );
}

function MobileListCard({
  comanda,
  onClick,
  onRequestPayment,
}: {
  comanda: ComandaCardType;
  onClick: () => void;
  onRequestPayment: (id: string, total: number) => void;
}) {
  const updateStatus = useUpdateComandaStatus();
  const nextStatus = NEXT_STATUS[comanda.status];
  const displayTime = comanda.scheduledTime ?? comanda.openTime;

  function handleAdvance() {
    if (!nextStatus) return;
    if (nextStatus === "finalizada") {
      onRequestPayment(comanda.id, comanda.totalAmount);
      return;
    }
    updateStatus.mutate({ comandaId: comanda.id, status: nextStatus });
  }

  return (
    <article className="rounded-xl border border-border bg-card p-3 shadow-sm">
      <button type="button" onClick={onClick} className="min-h-11 w-full text-left">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {comanda.customerName ?? "Cliente não informado"}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
              {comanda.cmdNumber} · {format(parseISO(displayTime), "dd/MM HH:mm", { locale: ptBR })}
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-primary">
            {formatCurrency(comanda.totalAmount)}
          </p>
        </div>
        {comanda.services.length > 0 && (
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {comanda.services.join(", ")}
          </p>
        )}
      </button>
      <div className="mt-1 flex min-h-11 items-center justify-between gap-2">
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLOR[comanda.status]}`}>
          {STATUS_LABEL[comanda.status]}
        </span>
        {nextStatus && (
          <button
            type="button"
            onClick={handleAdvance}
            disabled={updateStatus.isPending}
            className="flex min-h-11 items-center gap-1 rounded-lg bg-primary/10 px-3 text-xs font-medium text-primary disabled:opacity-50"
          >
            {updateStatus.isPending ? "..." : NEXT_LABEL[comanda.status]}
            <ChevronRight className="size-3.5" />
          </button>
        )}
      </div>
    </article>
  );
}

interface ComandaListViewProps {
  board: ComandasBoard["board"];
  isLoading?: boolean;
  viewerRole?: "admin" | "professional" | "receptionist" | null;
  viewerEmployeeId?: number | null;
}

export function ComandaListView({ board, isLoading, viewerRole, viewerEmployeeId }: ComandaListViewProps) {
  const [selectedComandaId, setSelectedComandaId] = useState<string | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<{ id: string; total: number } | null>(null);

  const allComandas = [
    ...board.abertas,
    ...board.emAtendimento,
    ...board.fechadas,
  ].sort((a, b) => {
    const ta = a.scheduledTime ?? a.openTime;
    const tb = b.scheduledTime ?? b.openTime;
    return tb.localeCompare(ta);
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded bg-muted" />
        ))}
      </div>
    );
  }

  if (allComandas.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-border">
        <p className="text-sm text-muted-foreground">Nenhuma comanda no período</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-2 md:hidden">
        {allComandas.map((comanda) => (
          <MobileListCard
            key={comanda.id}
            comanda={comanda}
            onClick={() => setSelectedComandaId(comanda.id)}
            onRequestPayment={(id, total) => setPaymentTarget({ id, total })}
          />
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
        <table className="w-full min-w-[520px] text-left">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="py-2.5 pl-4 pr-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">CMD</th>
              <th className="px-2 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Cliente</th>
              <th className="hidden px-2 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide sm:table-cell">Serviços</th>
              <th className="hidden px-2 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide md:table-cell">Horário</th>
              <th className="px-2 py-2.5 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Total</th>
              <th className="px-2 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</th>
              <th className="py-2.5 pl-2 pr-4" />
            </tr>
          </thead>
          <tbody>
            {allComandas.map((c) => (
              <ListRow
                key={c.id}
                comanda={c}
                onClick={() => setSelectedComandaId(c.id)}
                onRequestPayment={(id, total) => setPaymentTarget({ id, total })}
              />
            ))}
          </tbody>
        </table>
      </div>

      {selectedComandaId && (
        <ComandaDetailDialog
          comandaId={selectedComandaId}
          onClose={() => setSelectedComandaId(null)}
          viewerRole={viewerRole}
          viewerEmployeeId={viewerEmployeeId}
        />
      )}

      {paymentTarget && (
        <FecharComandaDialog
          comandaId={paymentTarget.id}
          totalAmount={paymentTarget.total}
          isOpen={true}
          onClose={() => setPaymentTarget(null)}
        />
      )}
    </>
  );
}
