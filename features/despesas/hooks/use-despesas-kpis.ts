"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";

import type { DespesasKpis } from "../types";

async function fetchDespesasKpis(start: Date, end: Date): Promise<DespesasKpis> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
  });
  const res = await fetch(`/api/despesas/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs");
  return res.json() as Promise<DespesasKpis>;
}

export function useDespesasKpis(referenceDate?: Date) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);

  return useQuery<DespesasKpis, Error>({
    queryKey: ["despesas", "kpis", start.toISOString()],
    queryFn: () => fetchDespesasKpis(start, end),
    staleTime: 30_000,
  });
}
