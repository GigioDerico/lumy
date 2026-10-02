"use client";
import { useQuery } from "@tanstack/react-query";
import type { PublicSalonResponse } from "../types";

export function usePublicSalon(salonId: string, initialData?: PublicSalonResponse) {
  return useQuery({
    queryKey: ["public-salon", salonId],
    ...(initialData ? { initialData } : {}),
    queryFn: async () => {
      const res = await fetch(`/api/public/salon/${salonId}`);
      if (res.status === 404) throw new Error("salon_not_found");
      if (!res.ok) throw new Error("salon_error");
      return res.json() as Promise<PublicSalonResponse>;
    },
  });
}
