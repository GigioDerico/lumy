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
import { formatCurrency } from "../lib/format-currency";
import type { ClosePaymentPayload } from "../types";

interface OpenVale {
  id: string;
  publicId: number;
  amount: number;
  reason: string | null;
}

interface FecharPagamentoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeName: string;
  employeePublicId: number;
  periodFrom: string;
  periodTo: string;
  totalCommissionCents: number;
  selectedCommissionIds: string[];
  openVales: OpenVale[];
  isLoading: boolean;
  onClose: (payload: ClosePaymentPayload) => void;
}

export function FecharPagamentoModal({
  open,
  onOpenChange,
  employeeName,
  employeePublicId,
  periodFrom,
  periodTo,
  totalCommissionCents,
  selectedCommissionIds,
  openVales,
  isLoading,
  onClose,
}: FecharPagamentoModalProps) {
  const [abaterVales, setAbaterVales] = useState(false);
  const [selectedValeIds, setSelectedValeIds] = useState<Set<string>>(new Set());
  const [createExpense, setCreateExpense] = useState(true);
  const [registerCashOutflow, setRegisterCashOutflow] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<EmployeePaymentMethod | "">("");
  const [error, setError] = useState("");

  const totalVales = openVales
    .filter((v) => selectedValeIds.has(v.id))
    .reduce((sum, v) => sum + v.amount, 0);

  const netAmount = totalCommissionCents - totalVales;

  function toggleVale(id: string) {
    setSelectedValeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setError("");
  }

  function handleSubmit() {
    if (selectedCommissionIds.length === 0) {
      setError("Selecione pelo menos uma comissao.");
      return;
    }
    if (totalVales > totalCommissionCents) {
      setError("Vales nao podem exceder comissao.");
      return;
    }
    if (registerCashOutflow && !paymentMethod) {
      setError("Escolha a forma de pagamento para lancar no caixa.");
      return;
    }

    onClose({
      employeePublicId,
      from: periodFrom,
      to: periodTo,
      commissionIds: selectedCommissionIds,
      valeIds: Array.from(selectedValeIds),
      createExpense,
      registerCashOutflow,
      paymentMethod: registerCashOutflow && paymentMethod !== "" ? paymentMethod : null,
    });
    setSelectedValeIds(new Set());
    setAbaterVales(false);
    setCreateExpense(true);
    setRegisterCashOutflow(false);
    setPaymentMethod("");
    setError("");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-[calc(100vw-1rem)] flex-col rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-base">Fechar Pagamento</DialogTitle>
          <p className="text-sm text-muted-foreground">Colaborador: {employeeName}</p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-4">
            <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Total de Comissao</p>
              <p className="mt-1 text-xl font-semibold">{formatCurrency(totalCommissionCents)}</p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Vai abater algum vale?</p>
              <div className="flex gap-4">
                <label className="flex min-h-[44px] items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="abater"
                    checked={!abaterVales}
                    onChange={() => { setAbaterVales(false); setSelectedValeIds(new Set()); setError(""); }}
                    className="size-4"
                  />
                  Nao
                </label>
                <label className="flex min-h-[44px] items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="abater"
                    checked={abaterVales}
                    onChange={() => setAbaterVales(true)}
                    className="size-4"
                  />
                  Sim
                </label>
              </div>
            </div>

            {abaterVales && (
              <div className="space-y-2">
                {isLoading ? (
                  <p className="text-sm text-muted-foreground">Carregando vales...</p>
                ) : openVales.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum vale em aberto.</p>
                ) : (
                  openVales.map((vale) => (
                    <label key={vale.id} className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={selectedValeIds.has(vale.id)}
                        onChange={() => toggleVale(vale.id)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{formatCurrency(vale.amount)}</p>
                        <p className="text-xs text-muted-foreground">{vale.reason || "Sem motivo"}</p>
                      </div>
                    </label>
                  ))
                )}
                {selectedValeIds.size > 0 && (
                  <p className="text-sm font-semibold text-foreground">
                    Total vales: {formatCurrency(totalVales)}
                  </p>
                )}
              </div>
            )}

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
                  <p className="text-sm font-medium">Criar conta a pagar</p>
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

            <div className="rounded-2xl border border-border/60 bg-primary/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Valor Liquido</p>
              <p className="mt-1 text-xl font-semibold text-primary">{formatCurrency(netAmount)}</p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-card px-5 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" className="min-h-[44px] rounded-full" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="button" className="min-h-[44px] rounded-full" onClick={handleSubmit}>
            Fechar Valores
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
