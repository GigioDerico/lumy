import { useQuery } from "@tanstack/react-query";

import type { StaffServicesTodayResponse } from "@/features/commands/types";

export function useStaffServicesToday(employeeId: number) {
  return useQuery({
    queryKey: ["staff", "services-today", employeeId],
    staleTime: 30_000,
    enabled: Boolean(employeeId),
    queryFn: async () => {
      const res = await fetch(`/api/staff/${employeeId}/services-today`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "staff_services_today_error");
      }
      return res.json() as Promise<StaffServicesTodayResponse>;
    },
  });
}
