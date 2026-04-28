"use client";
import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";
import type { VendasKpis } from "../types";

async function fetchVendasKpis(start: Date, end: Date): Promise<VendasKpis> {
  const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
  const res = await fetch(`/api/vendas/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs de vendas");
  return res.json() as Promise<VendasKpis>;
}

export function useVendasKpis(referenceDate?: Date) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);
  return useQuery<VendasKpis, Error>({
    queryKey: ["vendas", "kpis", start.toISOString()],
    queryFn: () => fetchVendasKpis(start, end),
    staleTime: 30_000,
  });
}
