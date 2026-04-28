"use client";
import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";
import type { Pagamento } from "../types";

interface PagamentosResponse {
  pagamentos: Pagamento[];
  total: number;
  page: number;
  pageSize: number;
}

async function fetchPagamentos(start: Date, end: Date, page: number): Promise<PagamentosResponse> {
  const params = new URLSearchParams({
    start: start.toISOString(), end: end.toISOString(),
    page: String(page), pageSize: "20",
  });
  const res = await fetch(`/api/pagamentos?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar pagamentos");
  return res.json() as Promise<PagamentosResponse>;
}

export function usePagamentos(referenceDate?: Date, page = 1) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);
  return useQuery<PagamentosResponse, Error>({
    queryKey: ["pagamentos", "list", start.toISOString(), page],
    queryFn: () => fetchPagamentos(start, end, page),
    staleTime: 30_000,
  });
}
