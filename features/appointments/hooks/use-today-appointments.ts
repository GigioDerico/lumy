"use client";

import { useQuery } from "@tanstack/react-query";

import type { TodayAppointmentsFilters, TodayAppointmentsResponse } from "../types";

async function fetchTodayAppointments(
  filters?: TodayAppointmentsFilters
): Promise<TodayAppointmentsResponse> {
  const params = new URLSearchParams();
  if (filters?.employee_id) params.set("employee_id", filters.employee_id);
  if (filters?.status) params.set("status", filters.status);

  const qs = params.toString();
  const url = `/api/appointments/today${qs ? `?${qs}` : ""}`;
  const response = await fetch(url);

  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("appointments_error");

  return response.json() as Promise<TodayAppointmentsResponse>;
}

export function useTodayAppointments(filters?: TodayAppointmentsFilters) {
  return useQuery({
    queryKey: ["appointments", "today", filters],
    queryFn: () => fetchTodayAppointments(filters),
    staleTime: 30_000,
  });
}
