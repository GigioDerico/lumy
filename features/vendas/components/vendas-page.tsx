"use client";
import { useState, useMemo, useCallback } from "react";
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subMonths, format } from "date-fns";
import { Search, X } from "lucide-react";
import { VendasKpiCards } from "./vendas-kpi-cards";
import { HistoricoVendasTable } from "./historico-vendas-table";
import { ExportarButton } from "./exportar-button";
import { useVendasKpis } from "../hooks/use-vendas-kpis";
import { useVendas } from "../hooks/use-vendas";
import { useVendasFuncionarios } from "../hooks/use-vendas-funcionarios";
import type { VendasFilters } from "../types";

type Preset = "hoje" | "semana" | "mes" | "mes-anterior" | "custom";

function getPeriod(preset: Preset, customStart: string, customEnd: string): { start: Date; end: Date } {
  const now = new Date();
  switch (preset) {
    case "hoje": return { start: startOfDay(now), end: endOfDay(now) };
    case "semana": return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
    case "mes-anterior": {
      const prev = subMonths(now, 1);
      return { start: startOfMonth(prev), end: endOfMonth(prev) };
    }
    case "custom": {
      const s = customStart ? new Date(customStart) : startOfMonth(now);
      const e = customEnd ? new Date(customEnd + "T23:59:59") : endOfMonth(now);
      return { start: s, end: e };
    }
    default: return { start: startOfMonth(now), end: endOfMonth(now) };
  }
}

const PRESET_LABELS: { value: Preset; label: string }[] = [
  { value: "hoje", label: "Hoje" },
  { value: "semana", label: "Semana" },
  { value: "mes", label: "Este mês" },
  { value: "mes-anterior", label: "Mês anterior" },
];

const PAYMENT_OPTIONS = [
  { value: "", label: "Todos" },
  { value: "pix", label: "PIX" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "cartão", label: "Cartão" },
];

export function VendasPage() {
  const [preset, setPreset] = useState<Preset>("mes");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerInput, setCustomerInput] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [page, setPage] = useState(1);

  const { start, end } = useMemo(
    () => getPeriod(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const { data: kpis, isLoading: kpisLoading } = useVendasKpis(start, end);
  const { data: funcionarios } = useVendasFuncionarios();
  const emptyKpis = { vendasHoje: 0, ticketMedio: 0, totalVendas: 0, valorTotal: 0, clientesAtendidos: 0 };

  const filters: VendasFilters = useMemo(
    () => ({ start, end, paymentMethod: paymentMethod || undefined, customerSearch: customerSearch || undefined, employeeId: employeeId || undefined, page }),
    [start, end, paymentMethod, customerSearch, employeeId, page]
  );

  const { data: vendasData, isLoading: vendasLoading } = useVendas(filters);

  const hasActiveFilters = paymentMethod || customerSearch || employeeId;

  const clearFilters = useCallback(() => {
    setPaymentMethod("");
    setCustomerSearch("");
    setCustomerInput("");
    setEmployeeId("");
    setPage(1);
  }, []);

  function handleCustomerSearch(e: React.FormEvent) {
    e.preventDefault();
    setCustomerSearch(customerInput);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Vendas</h1>
          <p className="mt-1 text-sm text-muted-foreground">Histórico de comandas finalizadas e faturamento.</p>
        </div>
        <ExportarButton />
      </div>

      {/* Filtros */}
      <div className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm">
        {/* Período */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Período:</span>
          {PRESET_LABELS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => { setPreset(p.value); setCustomStart(""); setCustomEnd(""); setPage(1); }}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                preset === p.value && preset !== "custom"
                  ? "bg-primary text-primary-foreground"
                  : "border border-border hover:bg-muted"
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPreset("custom")}
            className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              preset === "custom" ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted"
            }`}
          >
            Personalizado
          </button>
          {preset === "custom" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-[36px] rounded-lg border border-border bg-background px-2 py-1 text-xs"
              />
              <span className="text-xs text-muted-foreground">até</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="min-h-[36px] rounded-lg border border-border bg-background px-2 py-1 text-xs"
              />
            </div>
          )}
          {preset !== "custom" && (
            <span className="text-xs text-muted-foreground">
              {format(start, "dd/MM/yyyy")} — {format(end, "dd/MM/yyyy")}
            </span>
          )}
        </div>

        {/* Filtros secundários */}
        <div className="flex flex-wrap items-end gap-3">
          {/* Pagamento */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">Pagamento</label>
            <select
              value={paymentMethod}
              onChange={(e) => { setPaymentMethod(e.target.value); setPage(1); }}
              className="min-h-[40px] rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
            >
              {PAYMENT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          {/* Cliente */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">Cliente</label>
            <form onSubmit={handleCustomerSearch} className="flex items-center gap-1">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={customerInput}
                  onChange={(e) => {
                    setCustomerInput(e.target.value);
                    if (!e.target.value) setCustomerSearch("");
                  }}
                  placeholder="Buscar cliente..."
                  className="min-h-[40px] w-44 rounded-lg border border-border bg-background pl-8 pr-3 py-1.5 text-sm"
                />
              </div>
              <button type="submit" className="min-h-[40px] rounded-lg bg-muted px-2.5 text-xs font-medium hover:bg-muted/80">
                OK
              </button>
            </form>
          </div>

          {/* Funcionário */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">Funcionário</label>
            <select
              value={employeeId}
              onChange={(e) => { setEmployeeId(e.target.value); setPage(1); }}
              className="min-h-[40px] rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
            >
              <option value="">Todos</option>
              {(funcionarios ?? []).map((emp) => (
                <option key={emp.uuid ?? `emp-${emp.id}`} value={emp.id}>{emp.name}</option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              <X className="size-3.5" />
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      <VendasKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Histórico de Vendas</h2>
        <HistoricoVendasTable
          vendas={vendasData?.vendas ?? []}
          isLoading={vendasLoading}
          total={vendasData?.total ?? 0}
          page={page}
          pageSize={20}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
