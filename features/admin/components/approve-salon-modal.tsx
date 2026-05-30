"use client";

import { useState, useTransition } from "react";

import { approveSalon } from "../actions/approve-salon";
import type { AdminPlanRow } from "../types";

interface ApproveSalonModalProps {
  salonId: string;
  salonName: string;
  plans: Pick<AdminPlanRow, "id" | "name">[];
  onClose: () => void;
}

export function ApproveSalonModal({
  salonId,
  salonName,
  plans,
  onClose,
}: ApproveSalonModalProps) {
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlanId) {
      setError("Selecione um plano para continuar.");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await approveSalon({ salonId, planId: selectedPlanId });
      if (result.success) {
        onClose();
      } else {
        setError(
          result.error === "NOT_FOUND"
            ? "Salão não encontrado ou já aprovado."
            : "Erro ao aprovar. Tente novamente.",
        );
      }
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="mb-1 text-base font-semibold text-[#1a1a1a]">Aprovar empresa</h2>
        <p className="mb-4 text-sm text-black/60">{salonName}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="plan-select">
              Plano
            </label>
            <select
              id="plan-select"
              value={selectedPlanId}
              onChange={(e) => { setSelectedPlanId(e.target.value); setError(""); }}
              className="w-full rounded-lg border border-black/20 px-3 py-2 text-sm outline-none focus:border-[#6F2D5C]"
            >
              <option value="">Selecione um plano…</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-black/60 hover:bg-black/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending || !selectedPlanId}
              className="rounded-lg bg-[#6F2D5C] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 hover:bg-[#5a2449]"
            >
              {isPending ? "Aprovando…" : "Confirmar aprovação"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
