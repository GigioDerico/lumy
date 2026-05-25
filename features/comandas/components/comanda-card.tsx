"use client";

import { Clock, Scissors, User, ChevronRight } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import type { ComandaCard as ComandaCardType, ComandaKanbanStatus } from "../types";
import { useUpdateComandaStatus } from "../hooks/use-update-comanda-status";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

const NEXT_STATUS: Record<ComandaKanbanStatus, ComandaKanbanStatus | null> = {
  em_aberto: "em_atendimento",
  em_atendimento: "finalizada",
  finalizada: null,
};

const NEXT_ACTION_LABEL: Record<ComandaKanbanStatus, string> = {
  em_aberto: "Iniciar",
  em_atendimento: "Fechar",
  finalizada: "",
};

interface ComandaCardProps {
  comanda: ComandaCardType;
  onClick?: () => void;
  draggable?: boolean;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  onRequestPayment?: (comandaId: string, totalAmount: number) => void;
}

export function ComandaCard({ comanda, onClick, dragHandleProps, onRequestPayment }: ComandaCardProps) {
  const displayTime = comanda.scheduledTime ?? comanda.openTime;
  const timeLabel = comanda.scheduledTime ? "Agendado para" : "Aberta às";
  const updateStatus = useUpdateComandaStatus();

  const nextStatus = NEXT_STATUS[comanda.status];
  const nextLabel = NEXT_ACTION_LABEL[comanda.status];

  function handleQuickAdvance(e: React.MouseEvent) {
    e.stopPropagation();
    if (!nextStatus) return;
    if (nextStatus === "finalizada") {
      onRequestPayment?.(comanda.id, comanda.totalAmount);
      return;
    }
    updateStatus.mutate({ comandaId: comanda.id, status: nextStatus });
  }

  return (
    <div
      className="group cursor-pointer rounded-lg border border-border bg-card p-2.5 shadow-sm transition-shadow hover:shadow-md"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick?.()}
      {...dragHandleProps}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono font-medium text-muted-foreground">
          {comanda.cmdNumber}
        </span>
        {nextStatus && (
          <button
            type="button"
            onClick={handleQuickAdvance}
            disabled={updateStatus.isPending}
            className="flex items-center gap-0.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary hover:bg-primary/20 disabled:opacity-50 transition-colors"
            aria-label={`${nextLabel} comanda`}
          >
            {updateStatus.isPending ? "..." : nextLabel}
            <ChevronRight className="size-2.5" />
          </button>
        )}
      </div>

      <h3 className="mb-1.5 text-xs font-semibold text-foreground truncate">
        {comanda.customerName ?? "Cliente não informado"}
      </h3>

      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="size-3 shrink-0" />
          <span>
            {timeLabel}{" "}
            {format(parseISO(displayTime), "HH:mm", { locale: ptBR })}
          </span>
        </div>

        {comanda.services.length > 0 && (
          <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Scissors className="size-3 shrink-0 mt-0.5" />
            <span className="truncate">{comanda.services.join(", ")}</span>
          </div>
        )}

        {comanda.professionalName && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <User className="size-3 shrink-0" />
            <span className="truncate">{comanda.professionalName}</span>
          </div>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between border-t border-border pt-1.5">
        <span className="text-xs text-muted-foreground uppercase tracking-wide">Total estimado</span>
        <span className="text-xs font-semibold text-primary">
          {formatCurrency(comanda.totalAmount)}
        </span>
      </div>
    </div>
  );
}
