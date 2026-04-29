// features/fluxo-caixa/hooks/use-movimentacoes.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { MovimentacoesResult, MovimentacoesParams } from "../types";

async function fetchMovimentacoes(params: MovimentacoesParams): Promise<MovimentacoesResult> {
  const sp = new URLSearchParams({
    start:    params.start,
    end:      params.end,
    page:     String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 20),
  });
  if (params.tipo)      sp.set("tipo",      params.tipo);
  if (params.categoria) sp.set("categoria", params.categoria);

  const res = await fetch(`/api/fluxo-caixa/movimentacoes?${sp.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar movimentações");
  return res.json() as Promise<MovimentacoesResult>;
}

export function useMovimentacoes(params: MovimentacoesParams) {
  return useQuery<MovimentacoesResult, Error>({
    queryKey: ["fluxo-caixa", "movimentacoes", params],
    queryFn:  () => fetchMovimentacoes(params),
    staleTime: 30_000,
  });
}
