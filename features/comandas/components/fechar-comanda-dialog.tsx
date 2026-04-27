"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Receipt } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    centavos / 100
  );
}

type PaymentMethod = "Dinheiro" | "PIX" | "Cartão";

interface PaymentEntry {
  method: PaymentMethod;
  amount: number; // em centavos
}

interface FecharComandaDialogProps {
  comandaId: string;
  totalAmount: number; // em centavos
  isOpen: boolean;
  onClose: () => void;
}

async function closeComanda(ticketId: string, payments: PaymentEntry[]) {
  const res = await fetch(`/api/commands/${ticketId}/close`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      payments: payments.map((p) => ({
        method: p.method,
        amount: p.amount / 100, // API espera em reais
      })),
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export function FecharComandaDialog({ comandaId, totalAmount, isOpen, onClose }: FecharComandaDialogProps) {
  const [payments, setPayments] = useState<PaymentEntry[]>([
    { method: "Dinheiro", amount: totalAmount },
  ]);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => closeComanda(comandaId, payments),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
      void queryClient.invalidateQueries({ queryKey: ["comanda-detail", comandaId] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "metrics"] });
      toast.success("Comanda fechada com sucesso!");
      onClose();
    },
    onError: (err: Error) => {
      const msgs: Record<string, string> = {
        comanda_not_found: "Comanda não encontrada",
        already_closed: "Comanda já está fechada",
        invalid_amount: "Valor de pagamento inválido",
        amount_mismatch: "Valor do pagamento não corresponde ao total",
      };
      setError(msgs[err.message] ?? "Erro ao fechar comanda");
    },
  });

  const totalPagamento = payments.reduce((sum, p) => sum + p.amount, 0);
  const restante = totalAmount - totalPagamento;

  function addPayment() {
    setPayments((prev) => [...prev, { method: "Dinheiro", amount: 0 }]);
  }

  function removePayment(index: number) {
    setPayments((prev) => prev.filter((_, i) => i !== index));
  }

  function updatePayment(index: number, field: keyof PaymentEntry, value: unknown) {
    setPayments((prev) =>
      prev.map((p, i) => {
        if (i !== index) return p;
        if (field === "amount") {
          // converter reais digitados para centavos
          const reais = typeof value === "string" ? parseFloat(value.replace(/,/g, ".")) || 0 : 0;
          return { ...p, amount: Math.round(reais * 100) };
        }
        if (field === "method") {
          return { ...p, method: value as PaymentMethod };
        }
        return p;
      })
    );
    setError("");
  }

  function handleSubmit() {
    setError("");
    if (payments.length === 0) {
      setError("Adicione pelo menos uma forma de pagamento.");
      return;
    }
    if (totalPagamento < totalAmount) {
      setError(`Faltam ${formatCurrency(restante)} para completar o valor.`);
      return;
    }
    mutation.mutate();
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="size-5 text-primary" />
            Fechar Comanda
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Total */}
          <div className="flex items-center justify-between rounded-lg border border-border bg-primary/5 px-4 py-3">
            <span className="text-sm font-medium">Total da Comanda</span>
            <span className="text-lg font-bold text-primary">{formatCurrency(totalAmount)}</span>
          </div>

          {/* Pagamentos */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Formas de Pagamento</p>
              <Button type="button" variant="ghost" size="sm" className="h-8 gap-1" onClick={addPayment}>
                <Plus className="size-3.5" />
                Adicionar
              </Button>
            </div>

            {payments.map((payment, index) => (
              <div key={index} className="flex items-center gap-2">
                <div className="flex-1">
                  <select
                    value={payment.method}
                    onChange={(e) => updatePayment(index, "method", e.target.value)}
                    className="h-9 w-full rounded-lg border border-border/80 bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                  >
                    <option value="Dinheiro">Dinheiro</option>
                    <option value="PIX">PIX</option>
                    <option value="Cartão">Cartão</option>
                  </select>
                </div>
                <div className="flex-1">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00"
                    value={payment.amount > 0 ? (payment.amount / 100).toFixed(2).replace(".", ",") : ""}
                    onChange={(e) => updatePayment(index, "amount", e.target.value)}
                    className="h-9 w-full rounded-lg border border-border/80 bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                  />
                </div>
                {payments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePayment(index)}
                    className="rounded p-1.5 text-muted-foreground hover:text-destructive"
                    aria-label="Remover pagamento"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Resumo */}
          <div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Total pago</span>
              <span className="font-medium">{formatCurrency(totalPagamento)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Restante</span>
              <span className={`font-medium ${restante > 0 ? "text-destructive" : "text-emerald-600"}`}>
                {formatCurrency(Math.abs(restante))}
              </span>
            </div>
            {restante < 0 && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Troco</span>
                <span className="font-medium text-emerald-600">{formatCurrency(Math.abs(restante))}</span>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs text-destructive">{error}</p>
          )}

          {/* Ações */}
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              size="sm"
              disabled={mutation.isPending}
              onClick={handleSubmit}
            >
              {mutation.isPending ? "Fechando..." : "Confirmar Pagamento"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
