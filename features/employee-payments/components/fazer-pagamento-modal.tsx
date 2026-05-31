"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PAYMENT_METHODS, type EmployeePaymentMethod } from "../lib/payment-options";
import { formatCurrency, formatDate } from "../lib/format-currency";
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
  const [createExpense, setCreateExpense] = useState(true);
  const [registerCashOutflow, setRegisterCashOutflow] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<EmployeePaymentMethod | "">("");
  const [error, setError] = useState("");

  function handleConfirm() {
    if (registerCashOutflow && !paymentMethod) {
      setError("Escolha a forma de pagamento para lancar no caixa.");
      return;
    }

    onPay({
      closurePublicId,
      createExpense,
      registerCashOutflow,
      paymentMethod: registerCashOutflow && paymentMethod !== "" ? paymentMethod : null,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-[calc(100vw-1rem)] flex-col rounded-2xl p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-base">Fazer Pagamento</DialogTitle>
          <p className="text-sm text-muted-foreground">Colaborador: {employeeName}</p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Fechamento</p>
                <p className="mt-1 text-sm font-medium">#{closurePublicId}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Período</p>
                <p className="mt-1 text-sm">{formatDate(periodFrom)} a {formatDate(periodTo)}</p>
              </div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-primary/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Valor a Pagar</p>
              <p className="mt-1 text-2xl font-semibold text-primary">{formatCurrency(netAmountCents)}</p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Lançamentos</p>
              <label className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={createExpense}
                  onChange={(e) => setCreateExpense(e.target.checked)}
                />
                <div>
                  <p className="text-sm font-medium">Lançar no contas a pagar</p>
                  <p className="text-xs text-muted-foreground">Registra como pagamento de colaborador nas despesas</p>
                </div>
              </label>

              <label className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={registerCashOutflow}
                  onChange={(e) => {
                    setRegisterCashOutflow(e.target.checked);
                    if (!e.target.checked) setPaymentMethod("");
                    setError("");
                  }}
                />
                <div>
                  <p className="text-sm font-medium">Lançar saída no caixa</p>
                  <p className="text-xs text-muted-foreground">Exige caixa aberto e forma de pagamento</p>
                </div>
              </label>

              {registerCashOutflow && (
                <div>
                  <label className="mb-1 block text-sm font-medium">Forma de pagamento</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => {
                      setPaymentMethod(e.target.value as EmployeePaymentMethod);
                      setError("");
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                  >
                    <option value="">Selecione</option>
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method} value={method}>{method}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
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
            onClick={handleConfirm}
          >
            {isLoading ? "Processando..." : "Confirmar Pagamento"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
