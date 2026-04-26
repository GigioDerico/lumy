"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { DesfazerChegadaPayload, DesfazerChegadaResponse } from "../types";

async function desfazerChegada(payload: DesfazerChegadaPayload): Promise<DesfazerChegadaResponse> {
  const res = await fetch("/api/operacao/recepcao/chegada", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export function useDesfazerChegada() {
  const queryClient = useQueryClient();

  return useMutation<DesfazerChegadaResponse, Error, DesfazerChegadaPayload>({
    mutationFn: desfazerChegada,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recepcao", "today"] });
      toast.success("Chegada desfeita com sucesso!");
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao desfazer chegada");
    },
  });
}
