"use client";

import { useState } from "react";
import { Banknote, TrendingDown } from "lucide-react";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import { useQuitarVale } from "../hooks/use-quitar-vale";
import type { Vale, SettlementType } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

interface QuitarValeDialogProps {
  vale: Vale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuitarValeDialog({ vale, open, onOpenChange }: QuitarValeDialogProps) {
  const [settlementType, setSettlementType] = useState<SettlementType>("manual");
  const { mutate, isPending } = useQuitarVale();

  function handleConfirm() {
    mutate(
      { valeId: vale.id, settlementType },
      { onSuccess: () => onOpenChange(false) }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Quitar Vale</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg bg-muted p-4 text-sm">
            <p className="font-medium text-foreground">{vale.employeeName}</p>
            <p className="text-muted-foreground">{vale.reason ?? "Sem motivo"}</p>
            <p className="mt-1 text-lg font-bold text-foreground">
              {formatCurrency(vale.amount)}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Forma de quitação</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSettlementType("manual")}
                className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-sm transition-colors ${
                  settlementType === "manual"
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Banknote className="size-5" />
                Pagamento manual
              </button>
              <button
                type="button"
                onClick={() => setSettlementType("commission")}
                className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-sm transition-colors ${
                  settlementType === "commission"
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <TrendingDown className="size-5" />
                Desconto comissão
              </button>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button className="flex-1" disabled={isPending} onClick={handleConfirm}>
              {isPending ? "Quitando..." : "Confirmar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
