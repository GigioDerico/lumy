// features/caixa/hooks/use-close-cash.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

interface CloseCashPayload {
  actual_total?: number;
}

async function closeCash(payload: CloseCashPayload) {
  const res = await fetch("/api/cashier/close", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Erro ao fechar caixa");
  }
  return res.json();
}

export function useCloseCash() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: closeCash,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cashier", "summary-today"] });
    },
  });
}
