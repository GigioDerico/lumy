// features/catalog/categories/hooks/use-create-category.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateCategoryPayload } from "../types";

async function createCategory(payload: CreateCategoryPayload) {
  const res = await fetch("/api/categories", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Erro ao criar categoria");
  }
  return res.json();
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createCategory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
  });
}
