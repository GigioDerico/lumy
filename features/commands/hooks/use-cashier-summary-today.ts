"use client";

import { useQuery } from "@tanstack/react-query";

import type { CashierSummaryTodayResponse } from "../types";

async function fetchCashierSummaryToday(): Promise<CashierSummaryTodayResponse> {
  const response = await fetch("/api/cashier/summary-today");

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("cashier_summary_today_error");

  return response.json() as Promise<CashierSummaryTodayResponse>;
}

export function useCashierSummaryToday() {
  return useQuery({
    queryKey: ["cashier", "summary-today"],
    queryFn: fetchCashierSummaryToday,
    staleTime: 30_000,
  });
}
