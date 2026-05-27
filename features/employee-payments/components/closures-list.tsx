"use client";

import { createBrowserClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "../lib/format-currency";
import type { EmployeeClosure } from "../types";

interface ClosuresListProps {
  closures: EmployeeClosure[];
  isLoading: boolean;
  onPay?: (closure: EmployeeClosure) => void;
}

async function openReceipt(receiptPath: string) {
  const supabase = createBrowserClient();
  const { data } = await supabase.storage
    .from("receipts")
    .createSignedUrl(receiptPath, 300);
  if (data?.signedUrl) {
    window.open(data.signedUrl, "_blank");
  }
}

export function ClosuresList({ closures, isLoading, onPay }: ClosuresListProps) {
  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
        <Skeleton className="h-8 w-48 rounded-full" />
        <div className="mt-4 space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="border-b border-border/60 px-5 py-4 md:px-6">
        <h2 className="text-base font-semibold text-foreground">Fechamentos</h2>
      </div>

      {closures.length === 0 ? (
        <div className="p-5 md:p-6">
          <p className="text-center text-sm text-muted-foreground">Nenhum fechamento encontrado.</p>
        </div>
      ) : (
        <>
          <div className="space-y-3 p-5 md:hidden">
            {closures.map((c) => (
              <article key={c.public_id} className="rounded-2xl border border-border/60 bg-background/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">#{c.public_id}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    c.status === "paid" ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"
                  }`}>
                    {c.status === "paid" ? "Pago" : "Pendente"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{c.period_from} a {c.period_to}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Comissao</p>
                    <p className="font-semibold">{formatCurrency(c.total_commission_cents)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Vales</p>
                    <p className="font-semibold">{formatCurrency(c.total_vales_cents)}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-dashed border-border pt-3">
                  <span className="text-sm text-muted-foreground">Liquido</span>
                  <span className="font-semibold">{formatCurrency(c.net_amount_cents)}</span>
                </div>
                <div className="mt-3 flex gap-2">
                  {c.status === "pending" && onPay && (
                    <Button type="button" className="min-h-[44px] flex-1 rounded-full" onClick={() => onPay(c)}>
                      Pagar
                    </Button>
                  )}
                  {c.receipt_path && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-[44px] flex-1 rounded-full"
                      onClick={() => openReceipt(c.receipt_path!)}
                    >
                      Comprovante
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="hidden md:block">
            <div className="grid grid-cols-[0.6fr_1fr_1fr_1fr_1fr_1fr] items-center gap-4 border-b border-border/60 px-6 py-3 text-xs font-semibold text-muted-foreground">
              <span>Periodo</span>
              <span>Comissao</span>
              <span>Vales</span>
              <span>Liquido</span>
              <span>Status</span>
              <span className="text-right">Acoes</span>
            </div>
            <ul className="divide-y divide-border/60">
              {closures.map((c) => (
                <li key={c.public_id} className="grid grid-cols-[0.6fr_1fr_1fr_1fr_1fr_1fr] items-center gap-4 px-6 py-4">
                  <span className="text-sm text-muted-foreground">{c.period_from} a {c.period_to}</span>
                  <span className="text-sm">{formatCurrency(c.total_commission_cents)}</span>
                  <span className="text-sm">{formatCurrency(c.total_vales_cents)}</span>
                  <span className="text-sm font-semibold">{formatCurrency(c.net_amount_cents)}</span>
                  <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
                    c.status === "paid" ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"
                  }`}>
                    {c.status === "paid" ? "Pago" : "Pendente"}
                  </span>
                  <div className="flex justify-end gap-2">
                    {c.receipt_path && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-[44px] rounded-full"
                        onClick={() => openReceipt(c.receipt_path!)}
                      >
                        Comprovante
                      </Button>
                    )}
                    {c.status === "pending" && onPay ? (
                      <Button type="button" size="sm" className="min-h-[44px] rounded-full" onClick={() => onPay(c)}>
                        Pagar
                      </Button>
                    ) : (
                      !c.receipt_path && <span className="text-xs text-muted-foreground">Pago</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
