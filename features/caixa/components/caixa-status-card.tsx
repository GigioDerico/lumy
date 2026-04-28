"use client";

import { Clock, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { CashierSummaryTodayResponse } from "@/features/commands";

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

interface CaixaStatusCardProps {
  summary: CashierSummaryTodayResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function CaixaStatusCard({
  summary,
  isLoading,
  isError,
  onRetry,
}: CaixaStatusCardProps) {
  if (isLoading) {
    return <Skeleton className="h-28 rounded-2xl" />;
  }

  if (isError) {
    return (
      <section className="rounded-2xl border border-destructive/20 bg-card p-5 shadow-sm">
        <p className="text-sm font-semibold text-destructive">
          Erro ao carregar resumo do caixa
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 min-h-[44px] rounded-full"
          onClick={onRetry}
        >
          Tentar novamente
        </Button>
      </section>
    );
  }

  const openedAt = summary?.cash_open?.opened_at;
  const openedBy = summary?.cash_open?.opened_by;
  const isClosed = summary?.closed === true;
  const statusLabel = isClosed ? "Fechado" : "Aberto";
  const statusClassName = isClosed
    ? "border-border/60 bg-muted text-muted-foreground"
    : "border-emerald-500/20 bg-emerald-500/10 text-emerald-700";
  const balance = summary?.actual_total ?? 0;

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm md:p-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Wallet className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Status do caixa
              </h2>
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClassName}`}
              >
                {statusLabel}
              </span>
            </div>
            {openedAt ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                <Clock className="size-4" />
                Aberto desde {formatTime(openedAt)}
                {openedBy ? ` por ${openedBy}` : ""}
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Nenhuma abertura registrada para hoje.
              </p>
            )}
          </div>
        </div>

        <div className="md:text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Saldo atual
          </p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            {formatCurrency(balance)}
          </p>
        </div>
      </div>
    </section>
  );
}
