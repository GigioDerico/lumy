"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { UpdateServicePayload, UpdatedService } from "../types";

type UpdateServiceInput = {
  id: number;
  payload: UpdateServicePayload;
};

export function useUpdateService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, payload }: UpdateServiceInput) => {
      const response = await fetch(`/api/services/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 400) throw new Error("validation_error");
      if (response.status === 401) throw new Error("unauthorized");
      if (response.status === 403) throw new Error("forbidden");
      if (response.status === 404) throw new Error("not_found");
      if (response.status === 409) throw new Error("duplicate_name");
      if (!response.ok) throw new Error("update_service_error");

      return response.json() as Promise<UpdatedService>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
}
