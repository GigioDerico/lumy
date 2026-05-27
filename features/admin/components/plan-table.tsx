"use client";

import { useState } from "react";
import type { AdminPlanRow } from "../types";

export function PlanTable({ plans }: { plans: AdminPlanRow[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (plans.length === 0) {
    return <p className="text-sm text-black/60">Nenhum plano cadastrado.</p>;
  }

  return (
    <div className="divide-y divide-black/5 rounded-lg border border-black/10 bg-white">
      {plans.map((plan) => (
        <div key={plan.id}>
          <button
            type="button"
            onClick={() => setExpanded(expanded === plan.id ? null : plan.id)}
            className="flex w-full min-h-11 items-center justify-between px-4 py-3 text-left hover:bg-black/[0.02]"
          >
            <div className="flex items-center gap-3">
              <span className="font-medium">{plan.name}</span>
              <span className="text-sm text-black/60">
                {plan.module_keys.length} módulo(s)
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-black/60">
              <span>{plan.salon_count} empresa(s)</span>
              <span>{expanded === plan.id ? "▲" : "▼"}</span>
            </div>
          </button>

          {expanded === plan.id ? (
            <div className="border-t border-black/5 bg-black/[0.02] px-4 py-3">
              <p className="mb-2 text-xs font-medium uppercase text-black/40">
                Módulos incluídos
              </p>
              <div className="flex flex-wrap gap-2">
                {plan.module_keys.map((key) => (
                  <span
                    key={key}
                    className="rounded bg-[#6F2D5C]/10 px-2 py-1 text-xs text-[#6F2D5C]"
                  >
                    {key}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
