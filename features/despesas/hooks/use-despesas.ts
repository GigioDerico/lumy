"use client";

import { useQuery } from "@tanstack/react-query";

import type { Despesa, DespesaFilter } from "../types";

interface DespesasResponse {
  despesas: Despesa[];
  total: number;
}

async function fetchDespesas(filter: DespesaFilter, page: number): Promise<DespesasResponse> {
  const params = new URLSearchParams({
    status: filter,
    page: String(page),
    pageSize: "20",
  });
  const res = await fetch(`/api/despesas?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar despesas");
  return res.json() as Promise<DespesasResponse>;
}

export function useDespesas(filter: DespesaFilter = "all", page = 1) {
  return useQuery<DespesasResponse, Error>({
    queryKey: ["despesas", "list", filter, page],
    queryFn: () => fetchDespesas(filter, page),
    staleTime: 30_000,
  });
}
