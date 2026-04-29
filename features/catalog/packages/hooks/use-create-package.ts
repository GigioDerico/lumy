// features/catalog/packages/hooks/use-create-package.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

export interface CreatePackagePayload {
  name: string;
  description?: string;
  duration_minutes: number;
  discount_percent: number;
  price: number;
  original_price: number;
  active?: boolean;
  service_ids: string[];
}

export function useCreatePackage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreatePackagePayload) => {
      const res = await fetch("/api/packages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Erro ao criar pacote");
      }
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["packages"] }),
  });
}
