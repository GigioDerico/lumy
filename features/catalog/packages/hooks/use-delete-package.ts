// features/catalog/packages/hooks/use-delete-package.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

async function deletePackage(id: number) {
  const res = await fetch(`/api/packages/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Erro ao excluir pacote");
  }
  return res.json();
}

export function useDeletePackage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deletePackage,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["packages"] }),
  });
}
