"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfWeek, endOfWeek } from "date-fns";

import type { ComandasBoard, ComandasPeriod } from "../types";

function getDefaultPeriod(): ComandasPeriod {
  const now = new Date();
  return {
    start: startOfWeek(now, { weekStartsOn: 1 }),
    end: endOfWeek(now, { weekStartsOn: 1 }),
    label: "semana",
  };
}

async function fetchComandasBoard(period: ComandasPeriod): Promise<ComandasBoard> {
  const params = new URLSearchParams({
    startDate: period.start.toISOString(),
    endDate: period.end.toISOString(),
  });
  const res = await fetch(`/api/comandas/board?${params.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<ComandasBoard>;
}

export function useComandasBoard(period?: ComandasPeriod, enabled = true) {
  const activePeriod = period ?? getDefaultPeriod();

  return useQuery<ComandasBoard, Error>({
    queryKey: ["comandas", "board", activePeriod.start.toISOString(), activePeriod.end.toISOString()],
    queryFn: () => fetchComandasBoard(activePeriod),
    enabled,
    staleTime: 30_000,
  });
}
