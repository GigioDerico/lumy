"use client";

import { useQuery } from "@tanstack/react-query";

import type { OpenCommandsResponse } from "../types";

async function fetchOpenCommands(): Promise<OpenCommandsResponse> {
  const response = await fetch("/api/commands/open");

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("commands_error");

  return response.json() as Promise<OpenCommandsResponse>;
}

export function useOpenCommands() {
  return useQuery({
    queryKey: ["commands", "open"],
    queryFn: fetchOpenCommands,
    staleTime: 30_000,
  });
}
