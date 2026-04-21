"use client";

import { useQuery } from "@tanstack/react-query";

import type { CustomersFilters, CustomersResponse } from "../types";

async function fetchCustomers(filters?: CustomersFilters): Promise<CustomersResponse> {
  const params = new URLSearchParams();
  if (filters?.page)   params.set("page",   String(filters.page));
  if (filters?.limit)  params.set("limit",  String(filters.limit));
  if (filters?.search) params.set("search", filters.search);

  const url = `/api/customers${params.size > 0 ? `?${params.toString()}` : ""}`;
  const response = await fetch(url);

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("customers_error");

  return response.json() as Promise<CustomersResponse>;
}

export function useCustomers(filters?: CustomersFilters) {
  return useQuery({
    queryKey: ["customers", filters],
    queryFn:  () => fetchCustomers(filters),
    staleTime: 30_000,
  });
}
