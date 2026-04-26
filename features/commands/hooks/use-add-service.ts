import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { AddServicePayload, AddServiceResponse } from "../types";

export function useAddService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AddServicePayload): Promise<AddServiceResponse> => {
      const res = await fetch("/api/commands/add-service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "add_service_error");
      }
      return res.json() as Promise<AddServiceResponse>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["commands", "open"] });
      toast.success("Serviço adicionado à comanda!");
    },
    onError: () => {
      toast.error("Erro ao adicionar serviço.");
    },
  });
}
