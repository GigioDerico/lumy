"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { CreateComandaPayload, CreateComandaResult } from "../types";

async function createComanda(payload: CreateComandaPayload): Promise<CreateComandaResult> {
  const res = await fetch("/api/comandas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<CreateComandaResult>;
}

export function useCreateComanda() {
  const queryClient = useQueryClient();

  return useMutation<CreateComandaResult, Error, CreateComandaPayload>({
    mutationFn: createComanda,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
      toast.success(`Comanda ${data.cmdNumber} criada com sucesso!`);
    },
    onError: (error) => {
      const msgs: Record<string, string> = {
        customer_not_found: "Cliente não encontrado",
        employee_not_found: "Profissional não encontrado",
        validation_error: "Dados inválidos. Verifique os campos.",
      };
      toast.error(msgs[error.message] ?? "Erro ao criar comanda");
    },
  });
}
