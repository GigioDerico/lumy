// features/catalog/services/hooks/use-services.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { ServicesResponse } from "../types";

interface Filters {
  search?: string;
  category_id?: number;
  page?: number;
  limit?: number;
}

async function fetchServices(filters: Filters): Promise<ServicesResponse> {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.category_id) params.set("category_id", String(filters.category_id));
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));

  const res = await fetch(`/api/services?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar serviços");
  return res.json() as Promise<ServicesResponse>;
}

export function useServices(filters: Filters = {}) {
  return useQuery<ServicesResponse, Error>({
    queryKey: ["services", "list", filters],
    queryFn: () => fetchServices(filters),
    staleTime: 30_000,
  });
}
