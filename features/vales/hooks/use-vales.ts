// features/vales/hooks/use-vales.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { Vale, ResumoColaborador } from "../types";

interface ValesResponse {
  vales: Vale[];
}

async function fetchVales(employeePublicId?: number): Promise<ValesResponse> {
  const url = new URL("/api/vales", window.location.origin);
  if (employeePublicId !== undefined) {
    url.searchParams.set("employeePublicId", String(employeePublicId));
  }
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Erro ao carregar vales");
  return res.json() as Promise<ValesResponse>;
}

export function useVales(employeePublicId?: number) {
  return useQuery<ValesResponse, Error>({
    queryKey: ["vales", "list", employeePublicId ?? "all"],
    queryFn: () => fetchVales(employeePublicId),
    staleTime: 30_000,
  });
}

export function useResumoColaboradores(vales: Vale[]): ResumoColaborador[] {
  const map = new Map<number, ResumoColaborador>();

  for (const v of vales) {
    if (!v.employeePublicId || !v.employeeName) continue;
    const existing = map.get(v.employeePublicId) ?? {
      employeeName: v.employeeName,
      employeePublicId: v.employeePublicId,
      emAberto: 0,
      quitado: 0,
    };
    if (v.status === "quitado") {
      existing.quitado += v.amount;
    } else {
      existing.emAberto += v.amount;
    }
    map.set(v.employeePublicId, existing);
  }

  return Array.from(map.values()).sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}
