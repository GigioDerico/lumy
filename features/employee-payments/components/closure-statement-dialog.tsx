"use client";

import dynamic from "next/dynamic";
import type { PDFDownloadLinkProps } from "@react-pdf/renderer";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { ReceiptDocument } from "./receipt-document";
import { resolveVisualTheme, type VisualTheme } from "@/features/establishment-theme/theme";
import { useClosureDetail } from "../hooks/use-closure-detail";
import { formatCurrency } from "../lib/format-currency";

const PDFDownloadLink = dynamic<PDFDownloadLinkProps>(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFDownloadLink),
  { ssr: false }
);

interface ClosureStatementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  closurePublicId: number | null;
}

export function ClosureStatementDialog({ open, onOpenChange, closurePublicId }: ClosureStatementDialogProps) {
  const [visualTheme, setVisualTheme] = useState<VisualTheme>("salon");
  const detailQuery = useClosureDetail(closurePublicId, open);
  const detail = detailQuery.data;

  useEffect(() => {
    const root = document.documentElement;
    const updateTheme = () => setVisualTheme(resolveVisualTheme(root.dataset.visualTheme));
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(root, { attributes: true, attributeFilter: ["data-visual-theme"] });
    return () => observer.disconnect();
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-[calc(100vw-1rem)] flex-col rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-base">Extrato do pagamento</DialogTitle>
          {detail?.closure && (
            <p className="text-sm text-muted-foreground">
              #{detail.closure.public_id} · {detail.closure.employee_name}
            </p>
          )}
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {detailQuery.isLoading && (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-12 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          )}

          {detailQuery.isError && (
            <p className="text-sm text-destructive">{detailQuery.error.message}</p>
          )}

          {detail && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Periodo</p>
                  <p className="mt-1 text-sm font-medium">{detail.closure.period_from} a {detail.closure.period_to}</p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Status</p>
                  <p className="mt-1 text-sm font-medium">{detail.closure.status === "paid" ? "Pago" : "Pendente"}</p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Pagamento</p>
                  <p className="mt-1 text-sm font-medium">{detail.closure.payment_method ?? "Nao lancado no caixa"}</p>
                </div>
              </div>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-foreground">Serviços feitos</h3>
                  <span className="text-sm font-semibold">{formatCurrency(detail.closure.total_commission_cents)}</span>
                </div>

                <div className="hidden overflow-x-auto rounded-xl border border-border/60 md:block">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-left text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Data</th>
                        <th className="px-4 py-3">Serviço</th>
                        <th className="px-4 py-3">Cliente</th>
                        <th className="px-4 py-3 text-right">Comissão</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {detail.commissions.map((commission) => (
                        <tr key={commission.commission_id}>
                          <td className="px-4 py-3 text-muted-foreground">{commission.date}</td>
                          <td className="px-4 py-3 font-medium">{commission.service_name}</td>
                          <td className="px-4 py-3 text-muted-foreground">{commission.customer_name ?? "Sem cliente"}</td>
                          <td className="px-4 py-3 text-right font-semibold">{formatCurrency(commission.commission_cents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-3 md:hidden">
                  {detail.commissions.map((commission) => (
                    <article key={commission.commission_id} className="rounded-xl border border-border/60 bg-background/40 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{commission.service_name}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{commission.date} · {commission.customer_name ?? "Sem cliente"}</p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold">{formatCurrency(commission.commission_cents)}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-foreground">Abatimentos</h3>
                  <span className="text-sm font-semibold text-red-600">-{formatCurrency(detail.closure.total_vales_cents)}</span>
                </div>

                {detail.vales.length === 0 ? (
                  <p className="rounded-xl border border-border/60 bg-background/40 p-4 text-sm text-muted-foreground">
                    Nenhum abatimento neste pagamento.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {detail.vales.map((vale) => (
                      <div key={vale.vale_id} className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{vale.reason || "Sem descricao"}</p>
                          <p className="text-xs text-muted-foreground">Vale #{vale.public_id}</p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold text-red-600">-{formatCurrency(vale.amount_cents)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-primary">Valor líquido</span>
                  <span className="text-xl font-semibold text-primary">{formatCurrency(detail.closure.net_amount_cents)}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-card px-5 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" className="min-h-[44px] rounded-full" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          {detail && (
            <PDFDownloadLink
              document={<ReceiptDocument data={detail} visualTheme={visualTheme} />}
              fileName={`extrato-pagamento-${detail.closure.public_id}.pdf`}
            >
              {({ loading }) => (
                <Button type="button" className="min-h-[44px] rounded-full">
                  {loading ? "Gerando PDF..." : "Baixar PDF"}
                </Button>
              )}
            </PDFDownloadLink>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
