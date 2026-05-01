"use client";

import { useQuery } from "@tanstack/react-query";

import type { OpenValesResponse } from "../types";

async function fetchOpenVales(employeePublicId: number): Promise<OpenValesResponse> {
  const params = new URLSearchParams({ employeePublicId: String(employeePublicId), status: "open" });
  const res = await fetch(`/api/vales?${params.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Erro ao carregar vales");
  }
  return res.json() as Promise<OpenValesResponse>;
}

export function useEmployeeOpenVales(employeePublicId: number) {
  return useQuery<OpenValesResponse, Error>({
    queryKey: ["employee-open-vales", employeePublicId],
    queryFn: () => fetchOpenVales(employeePublicId),
    enabled: employeePublicId > 0,
    staleTime: 30_000,
  });
}
