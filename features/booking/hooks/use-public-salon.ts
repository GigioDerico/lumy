"use client";
import { useQuery } from "@tanstack/react-query";
import type { PublicSalonResponse } from "../types";

export function usePublicSalon(salonId: string) {
  return useQuery({
    queryKey: ["public-salon", salonId],
    queryFn: async () => {
      const res = await fetch(`/api/public/salon/${salonId}`);
      if (res.status === 404) throw new Error("salon_not_found");
      if (!res.ok) throw new Error("salon_error");
      return res.json() as Promise<PublicSalonResponse>;
    },
  });
}
