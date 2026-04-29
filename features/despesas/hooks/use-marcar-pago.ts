"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

async function marcarPago(id: string): Promise<void> {
  const res = await fetch(`/api/despesas/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "marcar_pago" }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export function useMarcarPago() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: marcarPago,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["despesas"] });
      toast.success("Despesa marcada como paga!");
    },
    onError: (err) => {
      if (err.message === "already_paid") {
        toast.error("Despesa já está paga");
      } else {
        toast.error("Erro ao marcar como paga");
      }
    },
  });
}
