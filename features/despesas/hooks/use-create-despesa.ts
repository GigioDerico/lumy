"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { CreateDespesaPayload, CreateDespesaResult } from "../types";

async function createDespesa(payload: CreateDespesaPayload): Promise<CreateDespesaResult> {
  const res = await fetch("/api/despesas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<CreateDespesaResult>;
}

export function useCreateDespesa() {
  const queryClient = useQueryClient();

  return useMutation<CreateDespesaResult, Error, CreateDespesaPayload>({
    mutationFn: createDespesa,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["despesas"] });
      toast.success(`Despesa ${data.dspNumber} registrada!`);
    },
    onError: () => {
      toast.error("Erro ao registrar despesa");
    },
  });
}
