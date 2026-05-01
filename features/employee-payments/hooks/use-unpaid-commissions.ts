"use client";

import { useQuery } from "@tanstack/react-query";

import type { UnpaidCommission } from "../types";

interface UnpaidCommissionsResponse {
  status: string;
  commissions: UnpaidCommission[];
}

async function fetchUnpaidCommissions(
  employeePublicId: number,
  from: string,
  to: string
): Promise<UnpaidCommissionsResponse> {
  const params = new URLSearchParams({
    employeePublicId: String(employeePublicId),
    from,
    to,
  });
  const res = await fetch(`/api/employee-payments/commissions?${params.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Erro ao carregar comissoes");
  }
  return res.json() as Promise<UnpaidCommissionsResponse>;
}

export function useUnpaidCommissions(employeePublicId: number, from: string, to: string) {
  return useQuery<UnpaidCommissionsResponse, Error>({
    queryKey: ["unpaid-commissions", employeePublicId, from, to],
    queryFn: () => fetchUnpaidCommissions(employeePublicId, from, to),
    enabled: employeePublicId > 0 && Boolean(from) && Boolean(to),
    staleTime: 30_000,
  });
}
