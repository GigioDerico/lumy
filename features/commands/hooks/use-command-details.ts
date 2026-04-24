"use client";

import { useQuery } from "@tanstack/react-query";

import type { CommandDetailsResponse } from "../types";

async function fetchCommandDetails(commandId: string): Promise<CommandDetailsResponse> {
  const response = await fetch(`/api/commands/${commandId}`);

  if (response.status === 400) throw new Error("validation_error");
  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (response.status === 404) throw new Error("not_found");
  if (!response.ok) throw new Error("command_details_error");

  return response.json() as Promise<CommandDetailsResponse>;
}

export function useCommandDetails(commandId: string | null | undefined) {
  return useQuery({
    queryKey: ["commands", "details", commandId],
    enabled: Boolean(commandId),
    staleTime: 30_000,
    queryFn: async () => {
      if (!commandId) {
        throw new Error("validation_error");
      }
      return fetchCommandDetails(commandId);
    },
  });
}
