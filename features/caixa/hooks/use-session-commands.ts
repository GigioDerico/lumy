// features/caixa/hooks/use-session-commands.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { OpenCommandsResponse } from "@/features/commands/types";

async function fetchSessionCommands(): Promise<OpenCommandsResponse> {
  const res = await fetch("/api/cashier/session-commands");
  if (!res.ok) throw new Error("Erro ao carregar comandas da sessão");
  return res.json() as Promise<OpenCommandsResponse>;
}

export function useSessionCommands() {
  return useQuery<OpenCommandsResponse, Error>({
    queryKey: ["cashier", "session-commands"],
    queryFn: fetchSessionCommands,
    staleTime: 10_000,
  });
}
