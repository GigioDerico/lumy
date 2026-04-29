"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { UpdateCommandStatusPayload, UpdateCommandStatusResponse } from "../types";

async function updateCommandStatus(payload: UpdateCommandStatusPayload): Promise<UpdateCommandStatusResponse> {
  const res = await fetch(`/api/commands/${payload.command_id}/status`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: payload.status }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export function useUpdateCommandStatus() {
  const queryClient = useQueryClient();

  return useMutation<UpdateCommandStatusResponse, Error, UpdateCommandStatusPayload>({
    mutationFn: updateCommandStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recepcao", "today"] });
      queryClient.invalidateQueries({ queryKey: ["commands", "open"] });
      toast.success("Status da comanda atualizado!");
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao atualizar status");
    },
  });
}
