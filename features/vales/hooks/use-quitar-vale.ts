// features/vales/hooks/use-quitar-vale.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { QuitarValePayload } from "../types";

async function quitarVale({ valeId, settlementType }: QuitarValePayload): Promise<void> {
  const res = await fetch(`/api/vales/${valeId}/quitar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ settlementType }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export function useQuitarVale() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, QuitarValePayload>({
    mutationFn: quitarVale,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vales"] });
      toast.success("Vale quitado com sucesso!");
    },
    onError: (err) => {
      if (err.message === "already_settled") {
        toast.error("Vale já foi quitado");
      } else {
        toast.error("Erro ao quitar vale");
      }
    },
  });
}
