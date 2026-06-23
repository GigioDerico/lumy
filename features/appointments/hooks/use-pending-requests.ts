"use client";

import { useQuery } from "@tanstack/react-query";

import type { AppointmentsListResponse } from "../types";

export const PENDING_REQUESTS_KEY = ["appointments", "pending"] as const;

export function usePendingRequests(enabled: boolean) {
  return useQuery({
    queryKey: PENDING_REQUESTS_KEY,
    enabled,
    queryFn: async () => {
      const res = await fetch("/api/appointments?status=Pendente");
      if (!res.ok) throw new Error("pending_requests_error");
      return res.json() as Promise<AppointmentsListResponse>;
    },
  });
}
