// features/caixa/hooks/use-cash-withdrawal.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

interface CashWithdrawalPayload {
  amount: number;
  reason: string;
}

async function createWithdrawal(payload: CashWithdrawalPayload) {
  const res = await fetch("/api/cashier/withdrawal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Erro ao registrar sangria");
  }
  return res.json();
}

export function useCashWithdrawal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createWithdrawal,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cashier", "summary-today"] });
    },
  });
}
