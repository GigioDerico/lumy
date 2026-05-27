"use client";

import { useQuery } from "@tanstack/react-query";

import type { EmployeesFilters, EmployeesResponse } from "../types";

type UseEmployeesOptions = {
  enabled?: boolean;
};

async function fetchEmployees(filters: EmployeesFilters = {}): Promise<EmployeesResponse> {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;
  const search = filters.search ?? "";

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    search,
  });

  const response = await fetch(`/api/employees?${params.toString()}`);

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (response.status === 400) throw new Error("invalid_params");
  if (!response.ok) throw new Error("employees_error");

  return response.json() as Promise<EmployeesResponse>;
}

export function useEmployees(filters: EmployeesFilters = {}, options: UseEmployeesOptions = {}) {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;
  const search = filters.search ?? "";

  return useQuery({
    queryKey: ["employees", { page, limit, search }],
    queryFn: () => fetchEmployees({ page, limit, search }),
    enabled: options.enabled ?? true,
    staleTime: 30_000,
  });
}
