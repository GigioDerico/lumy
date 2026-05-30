"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Receipt, Banknote } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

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

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    centavos / 100
  );
}

function parseMonetaryInput(raw: string): number {
  if (!raw || raw.trim() === "") return 0;
  // Remove tudo exceto dígitos, vírgula e ponto
  const cleaned = raw.trim().replace(/[^\d,.]/g, "");
  // Se tem vírgula e ponto, assume que vírgula é decimal (padrão BR)
  // Ex: "1.234,56" → "1234.56"
  let normalized = cleaned;
  if (normalized.includes(",") && normalized.includes(".")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else if (normalized.includes(",")) {
    normalized = normalized.replace(",", ".");
  }
  const reais = parseFloat(normalized);
  if (Number.isNaN(reais) || reais < 0) return 0;
  return Math.round(reais * 100);
}

function centsToDisplay(centavos: number): string {
  if (centavos === 0) return "";
  return (centavos / 100).toFixed(2).replace(".", ",");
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
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [inputValues, setInputValues] = useState<string[]>([]);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  // Resetar ao abrir
  useEffect(() => {
    if (isOpen) {
      setPayments([{ method: "Dinheiro", amount: totalAmount }]);
      setInputValues([centsToDisplay(totalAmount)]);
      setError("");
    }
  }, [isOpen, totalAmount]);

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
        caixa_closed: "Abra o caixa antes de finalizar comandas.",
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
    setInputValues((prev) => [...prev, ""]);
  }

  function removePayment(index: number) {
    setPayments((prev) => prev.filter((_, i) => i !== index));
    setInputValues((prev) => prev.filter((_, i) => i !== index));
  }

  function updatePaymentMethod(index: number, method: PaymentMethod) {
    setPayments((prev) =>
      prev.map((p, i) => (i === index ? { ...p, method } : p))
    );
    setError("");
  }

  function updatePaymentAmount(index: number, rawValue: string) {
    setInputValues((prev) =>
      prev.map((v, i) => (i === index ? rawValue : v))
    );
    const centavos = parseMonetaryInput(rawValue);
    setPayments((prev) =>
      prev.map((p, i) => (i === index ? { ...p, amount: centavos } : p))
    );
    setError("");
  }

  function fillTotalAmount(index: number) {
    const currentOthers = payments.reduce((sum, p, i) => (i === index ? sum : sum + p.amount), 0);
    const needed = Math.max(0, totalAmount - currentOthers);
    setPayments((prev) =>
      prev.map((p, i) => (i === index ? { ...p, amount: needed } : p))
    );
    setInputValues((prev) =>
      prev.map((v, i) => (i === index ? centsToDisplay(needed) : v))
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
              <div key={index} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <select
                      value={payment.method}
                      onChange={(e) => updatePaymentMethod(index, e.target.value as PaymentMethod)}
                      className="h-9 w-full rounded-lg border border-border/80 bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                    >
                      <option value="Dinheiro">Dinheiro</option>
                      <option value="PIX">PIX</option>
                      <option value="Cartão">Cartão</option>
                    </select>
                  </div>
                  <div className="flex-[2] relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={inputValues[index] ?? ""}
                      onChange={(e) => updatePaymentAmount(index, e.target.value)}
                      className="h-9 w-full rounded-lg border border-border/80 bg-card px-3 pr-20 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
                    />
                    <button
                      type="button"
                      onClick={() => fillTotalAmount(index)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary hover:bg-primary/20 transition-colors"
                      title="Preencher com valor restante"
                    >
                      Total
                    </button>
                  </div>
                  {payments.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePayment(index)}
                      className="rounded p-1.5 text-muted-foreground hover:text-destructive shrink-0"
                      aria-label="Remover pagamento"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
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
                {restante > 0 ? formatCurrency(restante) : "R$ 0,00"}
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
