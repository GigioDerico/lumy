"use client";
import { useQuery } from "@tanstack/react-query";
import type { DaySchedule } from "../types";

export function usePublicAvailability(args: {
  salonId: string;
  serviceId: number | null;
  employeeId: number | null; // null => sem preferência
  date: string | null;
}) {
  const { salonId, serviceId, employeeId, date } = args;
  return useQuery({
    queryKey: ["public-availability", salonId, serviceId, employeeId, date],
    enabled: Boolean(serviceId && date),
    queryFn: async () => {
      const params = new URLSearchParams({
        salonId,
        service_id: String(serviceId),
        employee_id: String(employeeId ?? -1),
        date: String(date),
      });
      const res = await fetch(`/api/public/availability?${params}`);
      if (!res.ok) throw new Error("availability_error");
      return (await res.json()) as DaySchedule & { date: string };
    },
  });
}
