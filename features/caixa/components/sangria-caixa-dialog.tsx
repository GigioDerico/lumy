// features/caixa/components/sangria-caixa-dialog.tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCashWithdrawal } from "../hooks/use-cash-withdrawal";

interface SangriaCaixaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function parseMonetaryInput(raw: string): number {
  if (!raw.trim()) return 0;
  const cleaned = raw.trim().replace(/[^\d,.]/g, "");
  let normalized = cleaned;
  if (normalized.includes(",") && normalized.includes(".")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else if (normalized.includes(",")) {
    normalized = normalized.replace(",", ".");
  }
  const value = Number.parseFloat(normalized);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100);
}

export function SangriaCaixaDialog({ open, onOpenChange }: SangriaCaixaDialogProps) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const withdrawal = useCashWithdrawal();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = parseMonetaryInput(amount);
    if (amountCents <= 0) {
      toast.error("Informe um valor válido.");
      return;
    }
    if (!reason.trim()) {
      toast.error("Informe o motivo da retirada.");
      return;
    }

    withdrawal.mutate(
      { amount: amountCents, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success("Sangria registrada com sucesso.");
          setAmount("");
          setReason("");
          onOpenChange(false);
        },
        onError: (err: Error) => {
          toast.error(err.message ?? "Erro ao registrar sangria.");
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-[calc(100vw-1rem)] flex-col rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="flex items-center justify-between text-base">
            <span>Sangria de Caixa</span>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          </DialogTitle>
          <p className="text-sm text-muted-foreground">Registre a retirada de dinheiro do caixa.</p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Valor (R$)</label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Motivo</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Depósito bancário, pagamento de fornecedor..."
              rows={3}
              className="min-h-[80px] w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              className="min-h-[44px] rounded-full"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="min-h-[44px] rounded-full"
              disabled={withdrawal.isPending}
            >
              {withdrawal.isPending ? "Registrando..." : "Registrar Sangria"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
