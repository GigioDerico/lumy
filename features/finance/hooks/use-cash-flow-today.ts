"use client";

import { useQuery } from "@tanstack/react-query";

import type { CashFlowTodayResponse } from "../types";

async function fetchCashFlowToday(): Promise<CashFlowTodayResponse> {
  const response = await fetch("/api/finance/cash-flow/today");

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("cash_flow_today_error");

  return response.json() as Promise<CashFlowTodayResponse>;
}

export function useCashFlowToday(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["finance", "cash-flow-today"],
    queryFn: fetchCashFlowToday,
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}
