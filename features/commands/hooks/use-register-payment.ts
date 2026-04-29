import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { RegisterPaymentPayload, RegisterPaymentResponse } from "../types";

export function useRegisterPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: RegisterPaymentPayload): Promise<RegisterPaymentResponse> => {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
          details?: string;
        };
        throw new Error(body.error ?? body.details ?? "register_payment_error");
      }

      return response.json() as Promise<RegisterPaymentResponse>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["commands"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "metrics"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "recent-commands"] });
    },
  });
}
