// features/catalog/packages/hooks/use-packages.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { PackagesResponse } from "../types";

interface Filters {
  search?: string;
  page?: number;
  limit?: number;
}

async function fetchPackages(filters: Filters): Promise<PackagesResponse> {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));

  const res = await fetch(`/api/packages?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar pacotes");
  return res.json() as Promise<PackagesResponse>;
}

export function usePackages(filters: Filters = {}) {
  return useQuery<PackagesResponse, Error>({
    queryKey: ["packages", "list", filters],
    queryFn: () => fetchPackages(filters),
    staleTime: 30_000,
  });
}
