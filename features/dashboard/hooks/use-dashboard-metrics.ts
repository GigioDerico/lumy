"use client";

import { useQuery } from "@tanstack/react-query";

import type { BirthdayPeriod, DashboardMetrics } from "../types";

async function fetchDashboardMetrics(period: BirthdayPeriod): Promise<DashboardMetrics> {
  const response = await fetch(`/api/dashboard/metrics?birthdayPeriod=${period}`);

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("metrics_error");

  return response.json() as Promise<DashboardMetrics>;
}

export function useDashboardMetrics() {
  return useDashboardMetricsForPeriod("week");
}

export function useDashboardMetricsForPeriod(period: BirthdayPeriod) {
  return useQuery({
    queryKey: ["dashboard", "metrics", period],
    queryFn: () => fetchDashboardMetrics(period),
    staleTime: 60_000,
  });
}
