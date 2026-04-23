import { useQuery } from "@tanstack/react-query";

import type { AvailabilityFilters, AvailabilityResponse } from "../types";

export function useAvailability(filters: AvailabilityFilters) {
  return useQuery({
    queryKey: ["availability", filters],
    staleTime: 0,
    enabled: Boolean(filters.employee_id && filters.date),
    queryFn: async () => {
      const params = new URLSearchParams({
        employee_id: String(filters.employee_id),
        date: filters.date,
        ...(filters.service_id && { service_id: filters.service_id }),
        ...(filters.duration_minutes && { duration_minutes: String(filters.duration_minutes) }),
      });
      const res = await fetch(`/api/availability?${params.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "availability_error");
      }
      return res.json() as Promise<AvailabilityResponse>;
    },
  });
}
