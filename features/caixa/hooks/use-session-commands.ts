"use client";

import { useQuery } from "@tanstack/react-query";

export interface SessionCommand {
  id: string;
  open_time: string;
  close_time: string | null;
  total_amount: number;
  status: string;
  customer: { id: string; name: string; phone: string | null } | null;
  items_count: number;
}

export interface SessionCommandsResponse {
  count: number;
  commands: SessionCommand[];
}

async function fetchSessionCommands(): Promise<SessionCommandsResponse> {
  const res = await fetch("/api/caixa/session-commands");
  if (res.status === 401) throw new Error("unauthorized");
  if (res.status === 403) throw new Error("forbidden");
  if (!res.ok) throw new Error("session_commands_error");
  return res.json() as Promise<SessionCommandsResponse>;
}

export function useSessionCommands(enabled: boolean) {
  return useQuery({
    queryKey: ["caixa", "session-commands"],
    queryFn: fetchSessionCommands,
    enabled,
    staleTime: 30_000,
  });
}
