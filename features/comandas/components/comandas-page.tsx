"use client";

import { useState, useMemo } from "react";
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek } from "date-fns";
import { LayoutGrid, List } from "lucide-react";

import { KpiCards } from "./kpi-cards";
import { ComandasTabs } from "./comandas-tabs";
import { ComandaListView } from "./comanda-list-view";
import { PeriodSelector } from "./period-selector";
import { NovaComandaDialog } from "./nova-comanda-dialog";
import { useComandasBoard } from "../hooks/use-comandas-board";
import { useComandasRealtime } from "../hooks/use-comandas-realtime";
import type { ComandasPeriod } from "../types";

type ViewMode = "cards" | "lista";

export function ComandasPage({
  salonId,
  viewerRole,
  viewerEmployeeId = null,
}: {
  salonId: string;
  viewerRole: "admin" | "professional" | "receptionist";
  viewerEmployeeId?: number | null;
}) {
  useComandasRealtime(salonId);
  const [period, setPeriod] = useState<ComandasPeriod>(() => {
    const now = new Date();
    return {
      start: startOfMonth(now),
      end: endOfMonth(now),
      label: "mes",
    };
  });
  const [viewMode, setViewMode] = useState<ViewMode>("cards");

  const weekPeriod = useMemo(() => {
    const now = new Date();
    return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }), label: "semana" as const };
  }, []);

  const { data, isLoading, error } = useComandasBoard(period);
  const isAdmin = viewerRole === "admin";
  const { data: weekData } = useComandasBoard(weekPeriod, isAdmin);

  const emptyBoard = { abertas: [], emAtendimento: [], fechadas: [] };
  const emptyKpis = { abertas: 0, emAtendimento: 0, fechadas: 0, faturamento: 0, faturamentoTotal: 0, faturamentoAnterior: 0 };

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

      {isAdmin && (
        <KpiCards
          kpis={data?.kpis ?? emptyKpis}
          faturamentoSemana={weekData?.kpis.faturamento ?? 0}
          isLoading={isLoading}
        />
      )}

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-foreground">Quadro de Comandas</h2>
          <div className="flex items-center gap-2">
            <PeriodSelector value={period} onChange={setPeriod} />
            <div className="flex rounded-lg border border-border overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "cards"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:bg-muted"
                }`}
                aria-label="Visualização cards"
              >
                <LayoutGrid className="size-3.5" />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("lista")}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "lista"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:bg-muted"
                }`}
                aria-label="Visualização lista"
              >
                <List className="size-3.5" />
                <span className="hidden sm:inline">Lista</span>
              </button>
            </div>
          </div>
        </div>

        {viewMode === "cards" ? (
          <ComandasTabs
            board={data?.board ?? emptyBoard}
            isLoading={isLoading}
            viewerRole={viewerRole}
            viewerEmployeeId={viewerEmployeeId}
          />
        ) : (
          <ComandaListView
            board={data?.board ?? emptyBoard}
            isLoading={isLoading}
            viewerRole={viewerRole}
            viewerEmployeeId={viewerEmployeeId}
          />
        )}
      </div>
    </div>
  );
}
