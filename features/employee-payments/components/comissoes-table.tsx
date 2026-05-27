"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "../lib/format-currency";
import type { UnpaidCommission } from "../types";

interface ComissoesTableProps {
  commissions: UnpaidCommission[];
  isLoading: boolean;
  selectedIds: Set<string>;
  onToggleId: (id: string) => void;
  onToggleAll: (checked?: boolean) => void;
  readOnly?: boolean;
}

export function ComissoesTable({ commissions, isLoading, selectedIds, onToggleId, onToggleAll, readOnly }: ComissoesTableProps) {
  const allSelected = commissions.length > 0 && commissions.every((c) => selectedIds.has(c.commission_id));

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
        <Skeleton className="h-8 w-48 rounded-full" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-4 md:px-6">
        <h2 className="text-base font-semibold text-foreground">Comissoes Nao Pagas</h2>
        <span className="text-sm text-muted-foreground">{commissions.length} registros</span>
      </div>

      {commissions.length === 0 ? (
        <div className="p-5 md:p-6">
          <p className="text-center text-sm text-muted-foreground">Nenhuma comissao pendente no periodo.</p>
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 p-5 md:hidden">
            {commissions.map((c) => (
              <article key={c.commission_id} className="rounded-2xl border border-border/60 bg-background/40 p-4">
                <div className="flex items-start gap-3">
                  {!readOnly && (
                    <label className="flex items-center gap-2 mt-0.5">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={selectedIds.has(c.commission_id)}
                        onChange={() => onToggleId(c.commission_id)}
                        aria-label="Selecionar comissao"
                      />
                    </label>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">{c.service_name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Cliente: {c.customer_name || "N/A"}</p>
                    <div className="mt-2 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{c.date}</span>
                      <span className="font-semibold">{formatCurrency(c.commission_cents)}</span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block">
            <div className={`grid ${readOnly ? "grid-cols-[1fr_1.5fr_1fr_1fr_1fr]" : "grid-cols-[2.5rem_1fr_1.5fr_1fr_1fr_1fr]"} items-center gap-4 border-b border-border/60 px-6 py-3 text-xs font-semibold text-muted-foreground`}>
              {!readOnly && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={allSelected}
                    onChange={(e) => onToggleAll(e.target.checked)}
                    aria-label="Selecionar todas comissoes"
                  />
                </label>
              )}
              <span>Servico</span>
              <span>Cliente</span>
              <span>Data</span>
              <span className="text-right">Valor</span>
              <span className="text-right">Ticket ID</span>
            </div>
            <ul className="divide-y divide-border/60">
              {commissions.map((c) => (
                <li key={c.commission_id} className={`grid ${readOnly ? "grid-cols-[1fr_1.5fr_1fr_1fr_1fr]" : "grid-cols-[2.5rem_1fr_1.5fr_1fr_1fr_1fr]"} items-center gap-4 px-6 py-4`}>
                  {!readOnly && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={selectedIds.has(c.commission_id)}
                        onChange={() => onToggleId(c.commission_id)}
                        aria-label="Selecionar comissao"
                      />
                    </label>
                  )}
                  <span className="text-sm text-foreground">{c.service_name}</span>
                  <span className="text-sm text-muted-foreground">{c.customer_name || "N/A"}</span>
                  <span className="text-sm text-muted-foreground">{c.date}</span>
                  <span className="text-right text-sm font-semibold">{formatCurrency(c.commission_cents)}</span>
                  <span className="text-right text-sm text-muted-foreground">{c.ticket_public_id}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
