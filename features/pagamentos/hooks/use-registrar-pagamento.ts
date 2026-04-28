"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { RegistrarPagamentoPayload, RegistrarPagamentoResult } from "../types";

async function registrarPagamento(payload: RegistrarPagamentoPayload): Promise<RegistrarPagamentoResult> {
  const res = await fetch("/api/pagamentos", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<RegistrarPagamentoResult>;
}

export function useRegistrarPagamento() {
  const queryClient = useQueryClient();
  return useMutation<RegistrarPagamentoResult, Error, RegistrarPagamentoPayload>({
    mutationFn: registrarPagamento,
    onSuccess: (data) => { void queryClient.invalidateQueries({ queryKey: ["pagamentos"] }); toast.success(`Pagamento ${data.pagNumber} registrado!`); },
    onError: (err) => {
      const msgs: Record<string, string> = { comanda_not_found: "Comanda não encontrada", validation_error: "Dados inválidos" };
      toast.error(msgs[err.message] ?? "Erro ao registrar pagamento");
    },
  });
}
