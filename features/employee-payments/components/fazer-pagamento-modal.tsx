"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "../lib/format-currency";
import type { PayClosurePayload } from "../types";

interface FazerPagamentoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  closurePublicId: number;
  employeeName: string;
  netAmountCents: number;
  periodFrom: string;
  periodTo: string;
  isLoading: boolean;
  onPay: (payload: PayClosurePayload) => void;
}

export function FazerPagamentoModal({
  open,
  onOpenChange,
  closurePublicId,
  employeeName,
  netAmountCents,
  periodFrom,
  periodTo,
  isLoading,
  onPay,
}: FazerPagamentoModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-[calc(100vw-1rem)] flex-col rounded-2xl p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-base">Fazer Pagamento</DialogTitle>
          <p className="text-sm text-muted-foreground">Colaborador: {employeeName}</p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-4">
            <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Periodo</p>
              <p className="mt-1 text-sm">{periodFrom} a {periodTo}</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-primary/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Valor a Pagar</p>
              <p className="mt-1 text-2xl font-semibold text-primary">{formatCurrency(netAmountCents)}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              Ao confirmar, sera criada uma despesa em &quot;Folha de Pagamento&quot; vinculada a este fechamento.
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-card px-5 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" className="min-h-[44px] rounded-full" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-[44px] rounded-full"
            disabled={isLoading}
            onClick={() => onPay({ closurePublicId })}
          >
            {isLoading ? "Processando..." : "Confirmar Pagamento"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
