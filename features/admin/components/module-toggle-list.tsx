"use client";

import { useState, useTransition } from "react";

import { toggleSalonModule } from "../actions/toggle-salon-module";
import type { AdminModuleRow, AdminSalonModuleRow } from "../types";

type Props = {
  salonId: string;
  modules: AdminModuleRow[];
  overrides: AdminSalonModuleRow[];
};

export function ModuleToggleList({ salonId, modules, overrides }: Props) {
  const initial = new Map(overrides.map((o) => [o.module_key, o.enabled]));
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isEnabled = (m: AdminModuleRow) => {
    if (m.is_core) return true;
    return state.get(m.key) ?? true;
  };

  const onToggle = (m: AdminModuleRow, next: boolean) => {
    if (m.is_core) return;
    const prev = new Map(state);
    setState((s) => new Map(s).set(m.key, next));
    setError(null);
    startTransition(async () => {
      const result = await toggleSalonModule({
        salonId,
        moduleKey: m.key,
        enabled: next,
      });
      if (!result.success) {
        setState(prev);
        setError(
          result.error === "CORE_MODULE"
            ? "Módulo essencial, não pode ser desabilitado."
            : "Falha ao salvar. Tente novamente.",
        );
      }
    });
  };

  return (
    <div>
      {error ? (
        <p className="mb-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      ) : null}
      <ul className="divide-y divide-black/5">
        {modules.map((m) => (
          <li key={m.key} className="flex items-center justify-between py-3">
            <div>
              <div className="font-medium">
                {m.label}
                {m.is_core ? (
                  <span className="ml-2 rounded bg-black/5 px-2 py-0.5 text-xs uppercase">
                    core
                  </span>
                ) : null}
              </div>
              {m.description ? (
                <div className="text-sm text-black/60">{m.description}</div>
              ) : null}
            </div>
            <input
              type="checkbox"
              checked={isEnabled(m)}
              disabled={m.is_core || pending}
              onChange={(e) => onToggle(m, e.target.checked)}
              className="h-5 w-5"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
