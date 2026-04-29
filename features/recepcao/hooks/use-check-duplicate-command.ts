"use client";

import { useQuery } from "@tanstack/react-query";
import type { CheckDuplicateCommandResponse } from "../types";

async function checkDuplicateCommand(customerId: string): Promise<CheckDuplicateCommandResponse> {
  const res = await fetch(`/api/commands/check-duplicate?customer_id=${encodeURIComponent(customerId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export function useCheckDuplicateCommand(customerId: string | null) {
  return useQuery<CheckDuplicateCommandResponse, Error>({
    queryKey: ["commands", "check-duplicate", customerId],
    queryFn: () => checkDuplicateCommand(customerId!),
    enabled: !!customerId,
    staleTime: 10_000,
  });
}
