"use client";

import { useQuery } from "@tanstack/react-query";

import type { ImportHistoryItem } from "../types";

export function useImportHistory() {
  return useQuery({
    queryKey: ["import-history"],
    queryFn: async () => {
      const response = await fetch("/api/imports/history");
      if (!response.ok) throw new Error("Falha ao carregar historico de importacoes");
      return (await response.json()) as { imports: ImportHistoryItem[] };
    },
    staleTime: 30_000,
  });
}
