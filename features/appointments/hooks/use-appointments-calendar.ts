import { useQuery } from "@tanstack/react-query";

import type {
  CalendarAppointmentsFilters,
  CalendarAppointmentsResponse,
} from "../types";

type UseAppointmentsCalendarOptions = {
  enabled?: boolean;
};

export function useAppointmentsCalendar(
  filters: CalendarAppointmentsFilters,
  options?: UseAppointmentsCalendarOptions
) {
  return useQuery({
    queryKey: ["appointments", "calendar", filters],
    enabled:
      (options?.enabled ?? true) &&
      Boolean(filters.range_start) &&
      Boolean(filters.range_end),
    staleTime: 30_000,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("range_start", filters.range_start);
      params.set("range_end", filters.range_end);
      if (filters.status) params.set("status", filters.status);
      if (filters.statuses?.length) params.set("status", filters.statuses.join(","));
      if (filters.employee_id) params.set("employee_id", filters.employee_id);
      if (filters.customer_id) params.set("customer_id", filters.customer_id);

      const res = await fetch(`/api/appointments/calendar?${params.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "list_calendar_appointments_error");
      }
      return res.json() as Promise<CalendarAppointmentsResponse>;
    },
  });
}
