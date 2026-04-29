// features/catalog/categories/hooks/use-delete-category.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

async function deleteCategory(id: number) {
  const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Erro ao excluir categoria");
  }
  return res.json();
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
  });
}
