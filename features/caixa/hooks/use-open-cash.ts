// features/caixa/hooks/use-open-cash.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

interface OpenCashPayload {
  open_amount?: number;
}

async function openCash(payload: OpenCashPayload) {
  const res = await fetch("/api/cashier/open", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Erro ao abrir caixa");
  }
  return res.json();
}

export function useOpenCash() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: openCash,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cashier", "summary-today"] });
    },
  });
}
