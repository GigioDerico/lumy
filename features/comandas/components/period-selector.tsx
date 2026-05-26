"use client";

import { startOfWeek, endOfWeek, startOfDay, endOfDay, startOfMonth, endOfMonth, subWeeks, subMonths } from "date-fns";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import type { ComandasPeriod, PeriodLabel } from "../types";

export function buildPeriod(label: PeriodLabel): ComandasPeriod {
  const now = new Date();
  switch (label) {
    case "hoje":
      return { start: startOfDay(now), end: endOfDay(now), label };
    case "semana":
      return {
        start: startOfWeek(now, { weekStartsOn: 1 }),
        end: endOfWeek(now, { weekStartsOn: 1 }),
        label,
      };
    case "semana_anterior": {
      const lastWeek = subWeeks(now, 1);
      return {
        start: startOfWeek(lastWeek, { weekStartsOn: 1 }),
        end: endOfWeek(lastWeek, { weekStartsOn: 1 }),
        label,
      };
    }
    case "mes":
      return { start: startOfMonth(now), end: endOfMonth(now), label };
    case "mes_anterior": {
      const lastMonth = subMonths(now, 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth), label };
    }
    default:
      return {
        start: startOfWeek(now, { weekStartsOn: 1 }),
        end: endOfWeek(now, { weekStartsOn: 1 }),
        label: "semana",
      };
  }
}

function periodRangeLabel(period: ComandasPeriod): string {
  if (period.label === "hoje") return "Hoje";
  if (period.label === "semana") return "Esta semana";
  if (period.label === "semana_anterior") return "Semana anterior";
  if (period.label === "mes") return "Este mês";
  if (period.label === "mes_anterior") return "Mês anterior";
  const start = format(period.start, "dd/MM", { locale: ptBR });
  const end = format(period.end, "dd/MM", { locale: ptBR });
  return `${start} – ${end}`;
}

interface PeriodSelectorProps {
  value: ComandasPeriod;
  onChange: (period: ComandasPeriod) => void;
}

export function PeriodSelector({ value, onChange }: PeriodSelectorProps) {
  return (
    <select
      value={value.label}
      onChange={(e) => onChange(buildPeriod(e.target.value as PeriodLabel))}
      className="h-9 rounded-lg border border-border bg-card px-3 text-sm outline-none focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20"
      aria-label="Selecionar período"
    >
      <option value="hoje">Hoje</option>
      <option value="semana">Esta semana</option>
      <option value="semana_anterior">Semana anterior</option>
      <option value="mes">Este mês</option>
      <option value="mes_anterior">Mês anterior</option>
    </select>
  );
}

export { periodRangeLabel };
