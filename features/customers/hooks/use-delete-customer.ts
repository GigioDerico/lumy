import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
      if (res.status === 404) throw new Error("not_found");
      if (res.status === 403) throw new Error("forbidden");
      if (!res.ok) throw new Error("delete_error");
      return res.json() as Promise<{ message: string }>;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["customer", id] });
    },
  });
}
