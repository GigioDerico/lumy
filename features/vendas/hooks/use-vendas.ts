"use client";
import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";
import type { Venda } from "../types";

interface VendasResponse {
  vendas: Venda[];
  total: number;
  page: number;
  pageSize: number;
}

async function fetchVendas(start: Date, end: Date, page: number): Promise<VendasResponse> {
  const params = new URLSearchParams({
    start: start.toISOString(), end: end.toISOString(),
    page: String(page), pageSize: "20",
  });
  const res = await fetch(`/api/vendas?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar vendas");
  return res.json() as Promise<VendasResponse>;
}

export function useVendas(referenceDate?: Date, page = 1) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);
  return useQuery<VendasResponse, Error>({
    queryKey: ["vendas", "list", start.toISOString(), page],
    queryFn: () => fetchVendas(start, end, page),
    staleTime: 30_000,
  });
}

export function useVendasExport(start: Date, end: Date) {
  return useQuery<VendasResponse, Error>({
    queryKey: ["vendas", "export", start.toISOString(), end.toISOString()],
    queryFn: () => fetchVendas(start, end, 1),
    enabled: false,
    staleTime: 0,
  });
}
