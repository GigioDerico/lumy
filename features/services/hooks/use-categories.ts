import { useQuery } from "@tanstack/react-query";

import type { CategoriesResponse } from "../types";

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch("/api/categories");
      if (!res.ok) throw new Error("fetch_error");
      return res.json() as Promise<CategoriesResponse>;
    },
    staleTime: 5 * 60 * 1000,
  });
}
