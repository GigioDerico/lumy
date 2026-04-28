// features/vales/hooks/use-vales-kpis.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";

import type { ValesKpis } from "../types";

async function fetchValesKpis(start: Date, end: Date): Promise<ValesKpis> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
  });
  const res = await fetch(`/api/vales/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs de vales");
  return res.json() as Promise<ValesKpis>;
}

export function useValesKpis(referenceDate?: Date) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);

  return useQuery<ValesKpis, Error>({
    queryKey: ["vales", "kpis", start.toISOString()],
    queryFn: () => fetchValesKpis(start, end),
    staleTime: 30_000,
  });
}
