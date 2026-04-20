"use client";

import { useQuery } from "@tanstack/react-query";

import type { DashboardMetrics } from "../types";

async function fetchDashboardMetrics(): Promise<DashboardMetrics> {
  const response = await fetch("/api/dashboard/metrics");

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("metrics_error");

  return response.json() as Promise<DashboardMetrics>;
}

export function useDashboardMetrics() {
  return useQuery({
    queryKey: ["dashboard", "metrics"],
    queryFn: fetchDashboardMetrics,
    staleTime: 60_000,
  });
}
