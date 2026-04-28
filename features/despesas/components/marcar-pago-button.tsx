"use client";

import { CheckCircle, Loader2 } from "lucide-react";

import { useMarcarPago } from "../hooks/use-marcar-pago";

interface MarcarPagoButtonProps {
  despesaId: string;
  isPaid: boolean;
}

export function MarcarPagoButton({ despesaId, isPaid }: MarcarPagoButtonProps) {
  const { mutate, isPending } = useMarcarPago();

  if (isPaid) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
        <CheckCircle className="size-3" />
        Pago
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => mutate(despesaId)}
      className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
    >
      {isPending ? <Loader2 className="size-3 animate-spin" /> : <CheckCircle className="size-3" />}
      Marcar pago
    </button>
  );
}
