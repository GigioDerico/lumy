"use client";

import { useState } from "react";
import { CheckCircle, XCircle } from "lucide-react";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useReviewVale } from "../hooks/use-review-vale";
import type { Vale } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

interface ReviewValeDialogProps {
  vale: Vale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReviewValeDialog({ vale, open, onOpenChange }: ReviewValeDialogProps) {
  const [step, setStep] = useState<"decide" | "approve" | "reject">("decide");
  const [createExpense, setCreateExpense] = useState(false);
  const [expenseCategory, setExpenseCategory] = useState("Serviços");
  const [payNow, setPayNow] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const { mutate, isPending } = useReviewVale();

  function handleApprove() {
    setStep("approve");
  }

  function handleReject() {
    setStep("reject");
  }

  function handleBack() {
    setStep("decide");
  }

  function handleConfirmApprove() {
    mutate({
      valeId: vale.id,
      action: "approve",
      createExpense,
      expenseCategory: createExpense ? expenseCategory : undefined,
      payNow,
    }, {
      onSuccess: () => {
        onOpenChange(false);
        resetForm();
      },
    });
  }

  function handleConfirmReject() {
    if (!rejectionReason.trim()) return;
    mutate({
      valeId: vale.id,
      action: "reject",
      rejectionReason,
    }, {
      onSuccess: () => {
        onOpenChange(false);
        resetForm();
      },
    });
  }

  function resetForm() {
    setStep("decide");
    setCreateExpense(false);
    setExpenseCategory("Serviços");
    setPayNow(false);
    setRejectionReason("");
  }

  return (
    <Dialog open={open} onOpenChange={(open) => { if (!open) { onOpenChange(false); resetForm(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Revisar Vale</DialogTitle>
        </DialogHeader>

        <div className="rounded-lg bg-muted p-4 text-sm">
          <p className="font-medium text-foreground">{vale.employeeName}</p>
          <p className="text-muted-foreground">{vale.reason ?? "Sem motivo"}</p>
          <p className="mt-1 text-lg font-bold text-foreground">
            {formatCurrency(vale.amount)}
          </p>
          <p className="text-xs text-muted-foreground">
            Vencimento: {vale.dueDate ?? "—"}
          </p>
        </div>

        {step === "decide" && (
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1 gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={handleReject}
            >
              <XCircle className="size-4" />
              Reprovar
            </Button>
            <Button className="flex-1 gap-2" onClick={handleApprove}>
              <CheckCircle className="size-4" />
              Aprovar
            </Button>
          </div>
        )}

        {step === "approve" && (
          <div className="space-y-4">
            <p className="text-sm font-medium text-foreground">Opções de aprovação</p>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={createExpense}
                onChange={(e) => setCreateExpense(e.target.checked)}
                className="mt-0.5 size-4 rounded border-border accent-primary"
              />
              <div className="flex-1">
                <span className="text-sm font-medium">Gerar despesa</span>
                <p className="text-xs text-muted-foreground">
                  Registra o valor como despesa operacional
                </p>
              </div>
            </label>

            {createExpense && (
              <div className="ml-7 space-y-1.5">
                <Label className="text-xs">Categoria</Label>
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="Despesa Fixa">Despesa Fixa</option>
                  <option value="Estoque">Estoque</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Manutenção">Manutenção</option>
                  <option value="Serviços">Serviços</option>
                </select>
              </div>
            )}

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={payNow}
                onChange={(e) => setPayNow(e.target.checked)}
                className="mt-0.5 size-4 rounded border-border accent-primary"
              />
              <div className="flex-1">
                <span className="text-sm font-medium">Gerar saída do caixa</span>
                <p className="text-xs text-muted-foreground">
                  O valor é debitado do caixa imediatamente
                </p>
              </div>
            </label>

            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1" onClick={handleBack}>
                Voltar
              </Button>
              <Button className="flex-1" disabled={isPending} onClick={handleConfirmApprove}>
                {isPending ? "Aprovando..." : "Confirmar Aprovação"}
              </Button>
            </div>
          </div>
        )}

        {step === "reject" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rejectionReason">Motivo da reprovação</Label>
              <Input
                id="rejectionReason"
                placeholder="Ex: Valor acima do permitido"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1" onClick={handleBack}>
                Voltar
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                disabled={isPending || !rejectionReason.trim()}
                onClick={handleConfirmReject}
              >
                {isPending ? "Reprovando..." : "Confirmar Reprovação"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
