"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

async function deleteComanda(comandaId: string): Promise<void> {
  const res = await fetch(`/api/comandas/${comandaId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export function useDeleteComanda() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: deleteComanda,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
      toast.success("Comanda excluída com sucesso!");
    },
    onError: (error) => {
      const msgs: Record<string, string> = {
        comanda_finalizada: "Comanda finalizada não pode ser excluída. Reabra antes.",
        forbidden: "Você não tem permissão para excluir comandas.",
        not_found: "Comanda não encontrada.",
      };
      toast.error(msgs[error.message] ?? "Erro ao excluir comanda");
    },
  });
}
