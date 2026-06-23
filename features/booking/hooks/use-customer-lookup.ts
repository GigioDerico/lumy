"use client";
import { useMutation } from "@tanstack/react-query";
import type { CustomerLookupResponse } from "../types";

export function useCustomerLookup(salonId: string) {
  return useMutation({
    mutationFn: async (phone: string) => {
      const params = new URLSearchParams({ salonId, phone });
      const res = await fetch(`/api/public/customer-lookup?${params}`);
      if (!res.ok) throw new Error("lookup_error");
      return res.json() as Promise<CustomerLookupResponse>;
    },
  });
}
