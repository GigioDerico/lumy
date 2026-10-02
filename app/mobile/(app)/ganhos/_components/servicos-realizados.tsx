"use client";

import { useState } from "react";
import type { ServicoRealizado } from "@/features/mobile/server/earnings";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function groupByDate(servicos: ServicoRealizado[]) {
  const map = new Map<string, ServicoRealizado[]>();
  for (const s of servicos) {
    const list = map.get(s.date) ?? [];
    list.push(s);
    map.set(s.date, list);
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}

function formatDate(dateStr: string) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });
}

export function ServicosRealizados({ servicos, showServicePrices }: { servicos: ServicoRealizado[]; showServicePrices: boolean }) {
  const [expandedDays, setExpandedDays] = useState<Set<string>>(() => {
    const groups = groupByDate(servicos);
    return new Set(groups.slice(0, 2).map(([d]) => d));
  });

  if (servicos.length === 0) {
    return null;
  }

  const groups = groupByDate(servicos);
  const totalValue = servicos.reduce((sum, s) => sum + (s.price ?? 0), 0);
  const totalCommission = servicos.reduce((sum, s) => sum + s.commission, 0);

  function toggleDay(date: string) {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="text-sm font-semibold text-foreground">Serviços realizados</p>
        <span className="text-xs text-muted-foreground">
          {servicos.length} serviço{servicos.length !== 1 ? "s" : ""}
        </span>
      </div>

      <div className={`grid ${showServicePrices ? "grid-cols-2" : "grid-cols-1"} gap-3 border-b border-border px-4 py-3`}>
        {showServicePrices && (
          <div>
            <p className="text-xs text-muted-foreground">Valor total</p>
            <p className="mt-0.5 break-words text-sm font-bold text-foreground">{formatCurrency(totalValue)}</p>
          </div>
        )}
        <div>
          <p className="text-xs text-muted-foreground">Comissão total</p>
          <p className="mt-0.5 break-words text-sm font-bold text-primary">{formatCurrency(totalCommission)}</p>
        </div>
      </div>

      <div className="divide-y divide-border">
        {groups.map(([date, items]) => {
          const isExpanded = expandedDays.has(date);
          const dayTotal = items.reduce((sum, s) => sum + (s.price ?? 0), 0);

          return (
            <div key={date}>
              <button
                type="button"
                onClick={() => toggleDay(date)}
                aria-expanded={isExpanded}
                className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-3 text-left"
              >
                <div>
                  <p className="text-sm font-medium text-foreground capitalize">{formatDate(date)}</p>
                  <p className="text-xs text-muted-foreground">
                    {items.length} serviço{items.length !== 1 ? "s" : ""}{showServicePrices && <> · {formatCurrency(dayTotal)}</>}
                  </p>
                </div>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className={`size-4 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {isExpanded && (
                <div className="divide-y divide-border border-t border-border">
                  {items.map((item, i) => (
                    <div key={i} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">{item.serviceName}</p>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                            <span>{item.time}</span>
                            <span>{item.cmdNumber}</span>
                            {item.clientName && <span className="truncate">{item.clientName}</span>}
                            {item.professionalName && <span className="truncate">{item.professionalName}</span>}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          {showServicePrices && item.price !== null && (
                            <p className="text-sm font-semibold text-foreground">{formatCurrency(item.price)}</p>
                          )}
                          <p className="text-sm text-primary">Comissão: {formatCurrency(item.commission)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
