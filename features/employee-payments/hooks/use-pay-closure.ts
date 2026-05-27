"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { PayClosurePayload } from "../types";

interface PayClosureResponse {
  status: string;
  expense_public_id?: number;
}

async function payClosure(payload: PayClosurePayload): Promise<PayClosureResponse> {
  const res = await fetch("/api/employee-payments/pay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Erro ao efetuar pagamento");
  }
  return res.json() as Promise<PayClosureResponse>;
}

export function usePayClosure() {
  const queryClient = useQueryClient();
  return useMutation<PayClosureResponse, Error, PayClosurePayload>({
    mutationFn: payClosure,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-closures"] });
      queryClient.invalidateQueries({ queryKey: ["despesas"] });
    },
  });
}
