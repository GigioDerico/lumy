"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateCategoryPayload, CreatedCategory } from "../types";

export function useCreateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateCategoryPayload) => {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 400) throw new Error("validation_error");
      if (response.status === 401) throw new Error("unauthorized");
      if (response.status === 403) throw new Error("forbidden");
      if (response.status === 409) throw new Error("duplicate_name");
      if (!response.ok) throw new Error("create_category_error");

      return response.json() as Promise<CreatedCategory>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
