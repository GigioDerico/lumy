"use client";

import { useQuery } from "@tanstack/react-query";

import type { EmployeeOptionsResponse } from "../types";

async function fetchEmployeeOptions(): Promise<EmployeeOptionsResponse> {
  const response = await fetch("/api/employees/options");

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("employee_options_error");

  return response.json() as Promise<EmployeeOptionsResponse>;
}

export function useEmployeeOptions() {
  return useQuery({
    queryKey: ["employee-options"],
    queryFn: fetchEmployeeOptions,
    staleTime: 30_000,
  });
}
