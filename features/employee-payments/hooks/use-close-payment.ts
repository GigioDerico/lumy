"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ClosePaymentPayload } from "../types";

interface ClosePaymentResponse {
  status: string;
  closure_public_id?: number;
  net_amount_cents?: number;
}

async function closePayment(payload: ClosePaymentPayload): Promise<ClosePaymentResponse> {
  const res = await fetch("/api/employee-payments/close", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const message = err.error === "cash_not_open"
      ? "Abra o caixa antes de lançar a saída."
      : err.error === "payment_method_required"
        ? "Escolha a forma de pagamento."
        : err.error || "Erro ao fechar pagamento";
    throw new Error(message);
  }
  return res.json() as Promise<ClosePaymentResponse>;
}

export function useClosePayment() {
  const queryClient = useQueryClient();
  return useMutation<ClosePaymentResponse, Error, ClosePaymentPayload>({
    mutationFn: closePayment,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["unpaid-commissions", variables.employeePublicId] });
      queryClient.invalidateQueries({ queryKey: ["employee-closures", variables.employeePublicId] });
      queryClient.invalidateQueries({ queryKey: ["employee-open-vales", variables.employeePublicId] });
    },
  });
}
