// features/fluxo-caixa/components/fluxo-caixa-page.tsx
"use client";

import { useState } from "react";
import {
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  startOfQuarter, endOfQuarter,
  startOfYear, endOfYear,
} from "date-fns";

import { FluxoCaixaKpiCards }    from "./fluxo-caixa-kpi-cards";
import { ResumoTable }           from "./resumo-table";
import { MovimentacoesRecentes } from "./movimentacoes-recentes";
import { useFluxoCaixaKpis }     from "../hooks/use-fluxo-caixa-kpis";
import { GROUPBY_MAP }           from "../types";
import type { FluxoCaixaPeriodo, FluxoCaixaKpis } from "../types";

const PERIODOS: { label: string; value: FluxoCaixaPeriodo }[] = [
  { label: "Semana",    value: "semana"    },
  { label: "Mês",      value: "mes"       },
  { label: "Trimestre",value: "trimestre" },
  { label: "Ano",      value: "ano"       },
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

const EMPTY_KPIS: FluxoCaixaKpis = { entradas: 0, saidas: 0, saldo: 0, margem: 0, resumo: [] };

export function FluxoCaixaPage() {
  const [periodo,     setPeriodo]     = useState<FluxoCaixaPeriodo>("mes");
  const [ref]                         = useState<Date>(new Date());
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd,   setCustomEnd]   = useState<string>("");

  const { start, end } = getDateRange(periodo, ref, customStart, customEnd);
  const groupBy        = GROUPBY_MAP[periodo];

  const { data: kpis, isLoading } = useFluxoCaixaKpis(
    start.toISOString(),
    end.toISOString(),
    groupBy,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Fluxo de Caixa</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Acompanhe entradas e saídas financeiras.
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
            <div className="flex items-center gap-2 text-sm">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
              <span className="text-muted-foreground">até</span>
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

      {/* KPI Cards */}
      <FluxoCaixaKpiCards kpis={kpis ?? EMPTY_KPIS} isLoading={isLoading} />

      {/* Resumo por sub-período */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Resumo por Período</h2>
        <ResumoTable resumo={kpis?.resumo ?? []} isLoading={isLoading} />
      </div>

      {/* Movimentações Recentes */}
      <MovimentacoesRecentes
        params={{ start: start.toISOString(), end: end.toISOString() }}
      />
    </div>
  );
}
