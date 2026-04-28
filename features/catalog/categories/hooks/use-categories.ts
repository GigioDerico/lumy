// features/catalog/categories/hooks/use-categories.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { CategoriesResponse } from "../types";

async function fetchCategories(): Promise<CategoriesResponse> {
  const res = await fetch("/api/categories");
  if (!res.ok) throw new Error("Erro ao carregar categorias");
  return res.json() as Promise<CategoriesResponse>;
}

export function useCategories() {
  return useQuery<CategoriesResponse, Error>({
    queryKey: ["categories", "list"],
    queryFn: fetchCategories,
    staleTime: 30_000,
  });
}
