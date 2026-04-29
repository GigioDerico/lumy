"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

type DeleteServiceResponse = {
  message: string;
};

export function useDeleteService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/services/${id}`, {
        method: "DELETE",
      });

      if (response.status === 400) throw new Error("validation_error");
      if (response.status === 401) throw new Error("unauthorized");
      if (response.status === 403) throw new Error("forbidden");
      if (response.status === 404) throw new Error("not_found");
      if (!response.ok) throw new Error("delete_service_error");

      return response.json() as Promise<DeleteServiceResponse>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
}
