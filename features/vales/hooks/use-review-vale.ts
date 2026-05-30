"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface ReviewValePayload {
  valeId: string;
  action: "approve" | "reject";
  rejectionReason?: string;
  createExpense?: boolean;
  expenseCategory?: string;
  payNow?: boolean;
}

async function reviewVale(payload: ReviewValePayload): Promise<void> {
  const { valeId, ...body } = payload;
  const res = await fetch(`/api/vales/${valeId}/review`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export function useReviewVale() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, ReviewValePayload>({
    mutationFn: reviewVale,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["vales"] });
      void queryClient.invalidateQueries({ queryKey: ["vales-kpis"] });
      void queryClient.invalidateQueries({ queryKey: ["despesas"] });
      void queryClient.invalidateQueries({ queryKey: ["cashier"] });
      if (variables.action === "approve") {
        toast.success(variables.payNow ? "Vale aprovado e pago" : "Vale aprovado");
      } else {
        toast.success("Vale reprovado");
      }
    },
    onError: (err) => {
      const msgs: Record<string, string> = {
        already_reviewed: "Vale já foi revisado",
        not_found: "Vale não encontrado",
      };
      toast.error(msgs[err.message] ?? "Erro ao revisar vale");
    },
  });
}
