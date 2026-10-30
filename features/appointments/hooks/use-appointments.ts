import { useQuery } from "@tanstack/react-query";

import type { AppointmentsListFilters, AppointmentsListResponse } from "../types";

type UseAppointmentsOptions = {
  enabled?: boolean;
};

export function useAppointments(
  filters?: AppointmentsListFilters,
  options?: UseAppointmentsOptions
) {
  return useQuery({
    queryKey: ["appointments", "list", filters ?? {}],
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.page) params.set("page", String(filters.page));
      if (filters?.date) params.set("date", filters.date);
      if (filters?.range_start) params.set("range_start", filters.range_start);
      if (filters?.range_end) params.set("range_end", filters.range_end);
      if (filters?.employee_id) params.set("employee_id", filters.employee_id);
      if (filters?.customer_id) params.set("customer_id", filters.customer_id);
      if (filters?.status) params.set("status", filters.status);
      if (filters?.statuses?.length) params.set("status", filters.statuses.join(","));

      const res = await fetch(`/api/appointments?${params.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "list_appointments_error");
      }
      return res.json() as Promise<AppointmentsListResponse>;
    },
  });
}
