"use client";

import { useQuery } from "@tanstack/react-query";

import type { ImportSessionDetail } from "../types";

export function useImportSession(sessionId: string | null) {
  return useQuery({
    queryKey: ["import-session", sessionId],
    enabled: Boolean(sessionId),
    queryFn: async () => {
      const response = await fetch(`/api/imports/sessions/${sessionId}`);
      if (!response.ok) throw new Error("Falha ao carregar previa da importacao");
      return (await response.json()) as ImportSessionDetail;
    },
    staleTime: 5_000,
  });
}
