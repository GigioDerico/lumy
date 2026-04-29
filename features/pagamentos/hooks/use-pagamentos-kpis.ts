"use client";
import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";
import type { PagamentosKpis } from "../types";

async function fetchPagamentosKpis(start: Date, end: Date): Promise<PagamentosKpis> {
  const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
  const res = await fetch(`/api/pagamentos/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs de pagamentos");
  return res.json() as Promise<PagamentosKpis>;
}

export function usePagamentosKpis(referenceDate?: Date) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);
  return useQuery<PagamentosKpis, Error>({
    queryKey: ["pagamentos", "kpis", start.toISOString()],
    queryFn: () => fetchPagamentosKpis(start, end),
    staleTime: 30_000,
  });
}
