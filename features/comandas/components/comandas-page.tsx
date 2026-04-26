"use client";

import { useState } from "react";
import { startOfWeek, endOfWeek } from "date-fns";

import { KpiCards } from "./kpi-cards";
import { ComandasKanban } from "./comandas-kanban";
import { PeriodSelector } from "./period-selector";
import { NovaComandaDialog } from "./nova-comanda-dialog";
import { useComandasBoard } from "../hooks/use-comandas-board";
import type { ComandasPeriod } from "../types";

export function ComandasPage() {
  const [period, setPeriod] = useState<ComandasPeriod>(() => {
    const now = new Date();
    return {
      start: startOfWeek(now, { weekStartsOn: 1 }),
      end: endOfWeek(now, { weekStartsOn: 1 }),
      label: "semana",
    };
  });

  const { data, isLoading, error } = useComandasBoard(period);

  const emptyBoard = { abertas: [], emAtendimento: [], fechadas: [] };
  const emptyKpis = { abertas: 0, emAtendimento: 0, fechadas: 0, faturamento: 0, faturamentoAnterior: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Visão Geral</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Acompanhe o desempenho do salão hoje.
          </p>
        </div>
        <NovaComandaDialog />
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm font-medium text-destructive">Erro ao carregar comandas</p>
          <p className="mt-0.5 text-xs text-destructive/80">{error.message}</p>
        </div>
      )}

      <KpiCards kpis={data?.kpis ?? emptyKpis} isLoading={isLoading} />

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-foreground">Quadro de Comandas</h2>
          <div className="flex items-center gap-2">
            <PeriodSelector
              value={period}
              onChange={setPeriod}
            />
          </div>
        </div>

        <ComandasKanban
          board={data?.board ?? emptyBoard}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
