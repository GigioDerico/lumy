"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { RegistrarChegadaPayload, RegistrarChegadaResponse } from "../types";

async function registrarChegada(payload: RegistrarChegadaPayload): Promise<RegistrarChegadaResponse> {
  const res = await fetch("/api/operacao/recepcao/chegada", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export function useRegistrarChegada() {
  const queryClient = useQueryClient();

  return useMutation<RegistrarChegadaResponse, Error, RegistrarChegadaPayload>({
    mutationFn: registrarChegada,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recepcao", "today"] });
      toast.success("Chegada registrada com sucesso!");
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao registrar chegada");
    },
  });
}
