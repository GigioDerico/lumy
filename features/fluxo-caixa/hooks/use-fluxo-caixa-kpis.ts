// features/fluxo-caixa/hooks/use-fluxo-caixa-kpis.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { FluxoCaixaKpis, GroupBy } from "../types";

async function fetchFluxoCaixaKpis(
  start: string,
  end: string,
  groupBy: GroupBy
): Promise<FluxoCaixaKpis> {
  const params = new URLSearchParams({ start, end, groupBy });
  const res = await fetch(`/api/fluxo-caixa/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs do fluxo de caixa");
  return res.json() as Promise<FluxoCaixaKpis>;
}

export function useFluxoCaixaKpis(start: string, end: string, groupBy: GroupBy) {
  return useQuery<FluxoCaixaKpis, Error>({
    queryKey: ["fluxo-caixa", "kpis", start, end, groupBy],
    queryFn:  () => fetchFluxoCaixaKpis(start, end, groupBy),
    staleTime: 30_000,
  });
}
