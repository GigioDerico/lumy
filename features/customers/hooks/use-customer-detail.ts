"use client";

import { useQuery } from "@tanstack/react-query";

import type { CustomerDetailResponse } from "../types";

export function useCustomerDetail(id: string) {
  return useQuery({
    queryKey: ["customer", id],
    queryFn: async () => {
      const res = await fetch(`/api/customers/${id}`);
      if (res.status === 404) throw new Error("not_found");
      if (!res.ok) throw new Error("fetch_error");
      return res.json() as Promise<CustomerDetailResponse>;
    },
    staleTime: 30_000,
    enabled: !!id,
  });
}
