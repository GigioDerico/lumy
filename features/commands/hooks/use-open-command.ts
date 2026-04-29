import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { OpenCommandPayload, OpenCommandResponse } from "../types";

export function useOpenCommand() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: OpenCommandPayload): Promise<OpenCommandResponse> => {
      const res = await fetch("/api/commands/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "open_command_error");
      }

      return res.json() as Promise<OpenCommandResponse>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["commands", "open"] });
      toast.success("Comanda aberta com sucesso!");
    },
    onError: () => {
      toast.error("Erro ao abrir comanda.");
    },
  });
}
