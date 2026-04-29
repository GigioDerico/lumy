"use client";

import { useQuery } from "@tanstack/react-query";
import type { RecepcaoResponse } from "../types";

async function fetchRecepcao(): Promise<RecepcaoResponse> {
  const res = await fetch("/api/operacao/recepcao");
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export function useRecepcao() {
  return useQuery<RecepcaoResponse, Error>({
    queryKey: ["recepcao", "today"],
    queryFn: fetchRecepcao,
    staleTime: 30_000,
  });
}
