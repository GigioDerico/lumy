// features/catalog/packages/hooks/use-update-package.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

export interface UpdatePackagePayload {
  name?: string;
  description?: string | null;
  duration_minutes?: number;
  discount_percent?: number;
  price?: number;
  original_price?: number;
  active?: boolean;
  service_ids?: number[];
}

interface UpdatePackageInput {
  id: number;
  payload: UpdatePackagePayload;
}

async function updatePackage({ id, payload }: UpdatePackageInput) {
  const res = await fetch(`/api/packages/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Erro ao atualizar pacote");
  }
  return res.json();
}

export function useUpdatePackage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updatePackage,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["packages"] }),
  });
}
