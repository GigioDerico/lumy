"use client";

import { useQuery } from "@tanstack/react-query";

import type { ClosureStatus, EmployeeClosure } from "../types";

interface EmployeeClosuresResponse {
  status: string;
  closures: EmployeeClosure[];
}

async function fetchEmployeeClosures(
  employeePublicId: number,
  status?: ClosureStatus
): Promise<EmployeeClosuresResponse> {
  const params = new URLSearchParams({ employeePublicId: String(employeePublicId) });
  if (status) params.set("status", status);
  const res = await fetch(`/api/employee-payments/closures?${params.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Erro ao carregar fechamentos");
  }
  return res.json() as Promise<EmployeeClosuresResponse>;
}

export function useEmployeeClosures(employeePublicId: number, status?: ClosureStatus) {
  return useQuery<EmployeeClosuresResponse, Error>({
    queryKey: ["employee-closures", employeePublicId, status],
    queryFn: () => fetchEmployeeClosures(employeePublicId, status),
    enabled: employeePublicId > 0,
    staleTime: 30_000,
  });
}
