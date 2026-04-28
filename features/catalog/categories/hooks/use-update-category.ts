// features/catalog/categories/hooks/use-update-category.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

export interface UpdateCategoryPayload {
  name?: string;
  description?: string | null;
  color?: string;
  icon?: string;
  active?: boolean;
}

interface UpdateCategoryInput {
  id: number;
  payload: UpdateCategoryPayload;
}

async function updateCategory({ id, payload }: UpdateCategoryInput) {
  const res = await fetch(`/api/categories/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Erro ao atualizar categoria");
  }
  return res.json();
}

export function useUpdateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateCategory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
  });
}
