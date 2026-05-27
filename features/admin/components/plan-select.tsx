"use client";

import { useState, useTransition } from "react";
import { updateSalonPlan } from "../actions/update-salon-plan";

type Props = {
  salonId: string;
  currentPlanId: string | null;
};

const PLANS = [
  { id: null,          label: "Nenhum" },
  { id: "basic",       label: "Básico" },
  { id: "pro",         label: "Pro" },
  { id: "enterprise",  label: "Enterprise" },
] as const;

export function PlanSelect({ salonId, currentPlanId }: Props) {
  const [planId, setPlanId] = useState<string | null>(currentPlanId);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const onChange = (value: string) => {
    const next = value === "" ? null : value;
    const prev = planId;
    setPlanId(next);
    setSaved(false);
    setError(null);
    startTransition(async () => {
      const result = await updateSalonPlan({
        salonId,
        plan_id: next as "basic" | "pro" | "enterprise" | null,
      });
      if (!result.success) {
        setPlanId(prev);
        setError("Falha ao atualizar plano.");
      } else {
        setSaved(true);
      }
    });
  };

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-black/60">Plano:</span>
      <select
        value={planId ?? ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={pending}
        className="min-h-11 rounded-md border border-black/20 px-2 py-2 text-sm focus:border-[#6F2D5C] focus:outline-none disabled:opacity-60"
      >
        {PLANS.map((p) => (
          <option key={String(p.id)} value={p.id ?? ""}>{p.label}</option>
        ))}
      </select>
      {saved && <span className="text-xs text-green-600">Salvo</span>}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
