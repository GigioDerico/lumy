"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { ComandaKanbanStatus } from "../types";

interface UpdateStatusPayload {
  comandaId: string;
  status: ComandaKanbanStatus;
}

interface UpdateStatusResult {
  id: string;
  status: string;
  requiresPayment: boolean;
}

async function updateComandaStatus(payload: UpdateStatusPayload): Promise<UpdateStatusResult> {
  const res = await fetch(`/api/comandas/${payload.comandaId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: payload.status }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<UpdateStatusResult>;
}

export function useUpdateComandaStatus() {
  const queryClient = useQueryClient();

  return useMutation<UpdateStatusResult, Error, UpdateStatusPayload>({
    mutationFn: updateComandaStatus,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comandas", "board"] });
    },
    onError: (error) => {
      const msgs: Record<string, string> = {
        invalid_transition: "Transição de status inválida",
        not_found: "Comanda não encontrada",
      };
      toast.error(msgs[error.message] ?? "Erro ao atualizar status");
    },
  });
}
