"use client";

import { useQuery } from "@tanstack/react-query";

import type { EmployeeCommissionSummaryResponse, EmployeeCommissionsQuery } from "../types";

function toQueryString(query: EmployeeCommissionsQuery) {
  const params = new URLSearchParams();

  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.period) params.set("period", query.period);

  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

async function fetchEmployeeCommissions(
  query: EmployeeCommissionsQuery
): Promise<EmployeeCommissionSummaryResponse> {
  const response = await fetch(
    `/api/finance/commissions/${query.employeeId}${toQueryString(query)}`
  );

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (response.status === 404) throw new Error("employee_not_found");
  if (response.status === 400) throw new Error("validation_error");
  if (!response.ok) throw new Error("employee_commissions_error");

  return response.json() as Promise<EmployeeCommissionSummaryResponse>;
}

export function useEmployeeCommissions(
  query: EmployeeCommissionsQuery,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ["finance", "employee-commissions", query],
    queryFn: () => fetchEmployeeCommissions(query),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}
