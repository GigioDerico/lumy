"use client";

import { useQuery } from "@tanstack/react-query";

import type { ServicesFilters, ServicesResponse } from "../types";

async function fetchServices(filters?: ServicesFilters): Promise<ServicesResponse> {
  const params = new URLSearchParams();

  if (filters?.category_id) params.set("category_id", String(filters.category_id));
  if (filters?.page) params.set("page", String(filters.page));
  if (filters?.limit) params.set("limit", String(filters.limit));
  if (filters?.search) params.set("search", filters.search);

  const url = `/api/services${params.size > 0 ? `?${params.toString()}` : ""}`;
  const response = await fetch(url);

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 400) throw new Error("validation_error");
  if (!response.ok) throw new Error("services_error");

  return response.json() as Promise<ServicesResponse>;
}

export function useServices(filters?: ServicesFilters) {
  return useQuery({
    queryKey: ["services", filters],
    queryFn: () => fetchServices(filters),
    staleTime: 30_000,
  });
}
