"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { UpdateComandaPayload } from "../types";

async function updateComanda(payload: UpdateComandaPayload): Promise<void> {
  const { comandaId, ...body } = payload;
  const res = await fetch(`/api/comandas/${comandaId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export function useUpdateComanda() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdateComandaPayload>({
    mutationFn: updateComanda,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
      toast.success("Comanda atualizada com sucesso!");
    },
    onError: (error) => {
      const msgs: Record<string, string> = {
        comanda_finalizada: "Comanda fechada não pode ser editada",
        not_found: "Comanda não encontrada",
      };
      toast.error(msgs[error.message] ?? "Erro ao atualizar comanda");
    },
  });
}
