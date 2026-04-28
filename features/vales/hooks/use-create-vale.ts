// features/vales/hooks/use-create-vale.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { CreateValePayload, CreateValeResult } from "../types";

async function createVale(payload: CreateValePayload): Promise<CreateValeResult> {
  const res = await fetch("/api/vales", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<CreateValeResult>;
}

export function useCreateVale() {
  const queryClient = useQueryClient();

  return useMutation<CreateValeResult, Error, CreateValePayload>({
    mutationFn: createVale,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["vales"] });
      toast.success(`Vale ${data.vleNumber} registrado!`);
    },
    onError: (err) => {
      const msgs: Record<string, string> = {
        employee_not_found: "Colaborador não encontrado",
        validation_error: "Dados inválidos",
      };
      toast.error(msgs[err.message] ?? "Erro ao registrar vale");
    },
  });
}
