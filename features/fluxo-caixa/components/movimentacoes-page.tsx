// features/fluxo-caixa/components/movimentacoes-page.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  startOfQuarter, endOfQuarter,
  startOfYear, endOfYear,
} from "date-fns";

import { MovimentacoesTable } from "./movimentacoes-table";
import type { FluxoCaixaPeriodo } from "../types";

const PERIODOS: { label: string; value: FluxoCaixaPeriodo }[] = [
  { label: "Semana",       value: "semana"        },
  { label: "Mês",         value: "mes"           },
  { label: "Trimestre",   value: "trimestre"     },
  { label: "Ano",         value: "ano"           },
  { label: "Personalizado", value: "personalizado" },
];

function getDateRange(
  periodo: FluxoCaixaPeriodo,
  ref: Date,
  customStart?: string,
  customEnd?: string,
): { start: Date; end: Date } {
  switch (periodo) {
    case "semana":     return { start: startOfWeek(ref, { weekStartsOn: 1 }), end: endOfWeek(ref, { weekStartsOn: 1 }) };
    case "mes":        return { start: startOfMonth(ref),   end: endOfMonth(ref)   };
    case "trimestre":  return { start: startOfQuarter(ref), end: endOfQuarter(ref) };
    case "ano":        return { start: startOfYear(ref),    end: endOfYear(ref)    };
    case "personalizado": {
      const s = customStart ? new Date(customStart) : startOfMonth(ref);
      const e = customEnd   ? new Date(customEnd)   : endOfMonth(ref);
      return { start: s, end: e };
    }
  }
}

export function MovimentacoesPage() {
  const [periodo,     setPeriodo]     = useState<FluxoCaixaPeriodo>("mes");
  const [ref]                         = useState<Date>(new Date());
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd,   setCustomEnd]   = useState<string>("");

  const { start, end } = getDateRange(periodo, ref, customStart, customEnd);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/fluxo-caixa"
            className="mb-1 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-3" /> Fluxo de Caixa
          </Link>
          <h1 className="text-2xl font-bold text-foreground">Todas as Movimentações</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Histórico completo de entradas e saídas.
          </p>
        </div>

        {/* Seletor de período */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-border text-sm">
            {PERIODOS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPeriodo(p.value)}
                className={`min-h-[44px] px-3 py-1.5 transition-colors ${
                  periodo === p.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {periodo === "personalizado" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
              <span className="text-sm text-muted-foreground">até</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
            </div>
          )}
        </div>
      </div>

      <MovimentacoesTable start={start.toISOString()} end={end.toISOString()} />
    </div>
  );
}
