"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type ComandaStatus = "em_aberto" | "em_atendimento" | "finalizada" | "cancelada";

export function ItemActions({
  comandaId,
  status,
}: {
  comandaId: string;
  status: ComandaStatus;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (status === "finalizada" || status === "cancelada") {
    return (
      <p className="rounded-xl border border-[#E7E1DC] bg-white px-4 py-3 text-center text-sm text-[#667085]">
        Comanda {status === "finalizada" ? "finalizada" : "cancelada"}.
      </p>
    );
  }

  const nextStatus = status === "em_aberto" ? "em_atendimento" : "finalizada";
  const label = status === "em_aberto" ? "Iniciar atendimento" : "Fechar comanda";

  function updateStatus() {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/comandas/${comandaId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!response.ok) {
        setError("Não foi possível atualizar a comanda.");
        return;
      }

      if (nextStatus === "finalizada") {
        router.push("/mobile/comandas");
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-2">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button
        type="button"
        onClick={updateStatus}
        disabled={isPending}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-[#6F2D5C] text-sm font-semibold text-white disabled:opacity-60"
      >
        {isPending ? "Salvando..." : label}
      </button>
    </div>
  );
}
