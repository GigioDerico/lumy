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

export function useVendasKpis(start?: Date, end?: Date) {
  const s = start ?? startOfMonth(new Date());
  const e = end ?? endOfMonth(new Date());
  return useQuery<VendasKpis, Error>({
    queryKey: ["vendas", "kpis", s.toISOString(), e.toISOString()],
    queryFn: () => fetchVendasKpis(s, e),
    staleTime: 30_000,
  });
}
