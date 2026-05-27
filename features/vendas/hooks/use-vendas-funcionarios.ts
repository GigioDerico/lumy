"use client";
import { useQuery } from "@tanstack/react-query";

interface FuncionarioOption {
  id: string;
  name: string;
}

async function fetchFuncionarios(): Promise<FuncionarioOption[]> {
  const res = await fetch("/api/vendas/funcionarios");
  if (!res.ok) return [];
  const data = (await res.json()) as { employees: FuncionarioOption[] };
  return data.employees;
}

export function useVendasFuncionarios() {
  return useQuery({
    queryKey: ["vendas", "funcionarios"],
    queryFn: fetchFuncionarios,
    staleTime: 60_000,
  });
}
