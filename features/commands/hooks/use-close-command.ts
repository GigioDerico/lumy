import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CloseCommandPayload, CloseCommandResponse } from "../types";

type CloseCommandMutationInput = {
  ticketId: string;
  payload: CloseCommandPayload;
};

export function useCloseCommand() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ticketId, payload }: CloseCommandMutationInput): Promise<CloseCommandResponse> => {
      const response = await fetch(`/api/commands/${ticketId}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
          details?: string;
        };
        throw new Error(body.error ?? body.details ?? "close_command_error");
      }

      return response.json() as Promise<CloseCommandResponse>;
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["commands", "open"] });
      void queryClient.invalidateQueries({ queryKey: ["commands", "detail", variables.ticketId] });
      void queryClient.invalidateQueries({ queryKey: ["commands", "details", variables.ticketId] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "metrics"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "recent-commands"] });
    },
  });
}
