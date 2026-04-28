"use client";

import { useState } from "react";
import { Filter } from "lucide-react";

import { DespesasKpiCards } from "./despesas-kpi-cards";
import { DespesasPorCategoria } from "./despesas-por-categoria";
import { RegistroDespesasTable } from "./registro-despesas-table";
import { NovaDespesaDialog } from "./nova-despesa-dialog";
import { useDespesasKpis } from "../hooks/use-despesas-kpis";
import type { DespesaFilter } from "../types";

const FILTERS: { label: string; value: DespesaFilter }[] = [
  { label: "Todas", value: "all" },
  { label: "Pagas", value: "pago" },
  { label: "Pendentes", value: "pendente" },
  { label: "Vencidas", value: "vencida" },
];

export function DespesasPage() {
  const [filter, setFilter] = useState<DespesaFilter>("all");
  const { data: kpis, isLoading: kpisLoading } = useDespesasKpis();

  const emptyKpis = { total: 0, pagas: 0, pendentes: 0, vencidas: 0, categories: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Despesas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gerencie todas as despesas e custos operacionais.
          </p>
        </div>
        <NovaDespesaDialog />
      </div>

      <DespesasKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />

      {kpis && kpis.categories.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-foreground">
            Despesas por Categoria (Mês)
          </h2>
          <DespesasPorCategoria categories={kpis.categories} />
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Registro de Despesas
          </h2>
          <div className="flex items-center gap-2">
            <Filter className="size-4 text-muted-foreground" />
            <div className="flex overflow-hidden rounded-lg border border-border text-sm">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  className={`min-h-[44px] px-3 py-1.5 transition-colors ${
                    filter === f.value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <RegistroDespesasTable filter={filter} />
      </div>
    </div>
  );
}
