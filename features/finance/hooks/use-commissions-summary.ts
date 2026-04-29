"use client";

import { useQuery } from "@tanstack/react-query";

import type { CommissionsSummaryQuery, CommissionsSummaryResponse } from "../types";

function toQueryString(query: CommissionsSummaryQuery) {
  const params = new URLSearchParams();

  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.period) params.set("period", query.period);

  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

async function fetchCommissionsSummary(
  query: CommissionsSummaryQuery
): Promise<CommissionsSummaryResponse> {
  const response = await fetch(`/api/finance/commissions-summary${toQueryString(query)}`);

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (response.status === 400) throw new Error("validation_error");
  if (!response.ok) throw new Error("commissions_summary_error");

  return response.json() as Promise<CommissionsSummaryResponse>;
}

export function useCommissionsSummary(
  query: CommissionsSummaryQuery = {},
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ["finance", "commissions-summary", query],
    queryFn: () => fetchCommissionsSummary(query),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}
