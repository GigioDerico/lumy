"use client";
import { useQuery } from "@tanstack/react-query";
import type { Venda, VendasFilters } from "../types";

interface VendasResponse {
  vendas: Venda[];
  total: number;
  page: number;
  pageSize: number;
}

async function fetchVendas(filters: VendasFilters): Promise<VendasResponse> {
  const params = new URLSearchParams({
    start: filters.start.toISOString(),
    end: filters.end.toISOString(),
    page: String(filters.page ?? 1),
    pageSize: "20",
  });
  if (filters.paymentMethod) params.set("payment_method", filters.paymentMethod);
  if (filters.customerSearch?.trim()) params.set("customer_search", filters.customerSearch.trim());
  if (filters.employeeId) params.set("employee_id", filters.employeeId);

  const res = await fetch(`/api/vendas?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar vendas");
  return res.json() as Promise<VendasResponse>;
}

export function useVendas(filters: VendasFilters) {
  return useQuery<VendasResponse, Error>({
    queryKey: [
      "vendas", "list",
      filters.start.toISOString(),
      filters.end.toISOString(),
      filters.paymentMethod ?? "",
      filters.customerSearch ?? "",
      filters.employeeId ?? "",
      filters.page ?? 1,
    ],
    queryFn: () => fetchVendas(filters),
    staleTime: 30_000,
  });
}

export function useVendasExport(start: Date, end: Date) {
  return useQuery<VendasResponse, Error>({
    queryKey: ["vendas", "export", start.toISOString(), end.toISOString()],
    queryFn: () => fetchVendas({ start, end, page: 1 }),
    enabled: false,
    staleTime: 0,
  });
}
