// features/caixa/components/abrir-caixa-dialog.tsx
"use client";

import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useOpenCash } from "../hooks/use-open-cash";

interface AbrirCaixaDialogProps {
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

export function AbrirCaixaDialog({ open, onOpenChange }: AbrirCaixaDialogProps) {
  const [amount, setAmount] = useState("");
  const openCash = useOpenCash();

  // Reset amount when dialog opens
  useEffect(() => {
    if (open) {
      setAmount("");
    }
  }, [open]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = parseMonetaryInput(amount);

    openCash.mutate(
      { open_amount: amountCents },
      {
        onSuccess: () => {
          toast.success("Caixa aberto com sucesso.");
          setAmount("");
          onOpenChange(false);
        },
        onError: (err: Error) => {
          console.error("Erro ao abrir caixa:", err.message);
          if (err.message === "already_open") {
            toast.error("O caixa já está aberto para hoje.");
          } else if (err.message === "unauthorized") {
            toast.error("Sessão expirada. Faça login novamente.");
          } else if (err.message === "forbidden") {
            toast.error("Você não tem permissão para abrir o caixa.");
          } else {
            toast.error(err.message || "Erro ao abrir caixa. Tente novamente.");
          }
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Wallet className="size-5 text-primary" />
            Abrir Caixa
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium">
              Valor de abertura (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Deixe em branco ou 0 se não houver dinheiro no caixa.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px] rounded-lg"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="min-h-[44px] rounded-lg"
              disabled={openCash.isPending}
            >
              {openCash.isPending ? "Abrindo..." : "Abrir Caixa"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
