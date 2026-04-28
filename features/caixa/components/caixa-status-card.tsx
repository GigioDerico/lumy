"use client";

import { Clock, Lock, MinusCircle, PlusCircle, RotateCcw, Wallet, XCircle } from "lucide-react";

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
  onOpenCash: () => void;
  onCloseCash: () => void;
  onSangria: () => void;
}

export function CaixaStatusCard({
  summary,
  isLoading,
  isError,
  onRetry,
  onOpenCash,
  onCloseCash,
  onSangria,
}: CaixaStatusCardProps) {
  if (isLoading) {
    return <Skeleton className="h-32 rounded-2xl" />;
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
  const closedAt = summary?.cash_open?.closed_at;
  const closedBy = summary?.cash_open?.closed_by;
  const isClosed = summary?.closed === true;
  const hasOpenSession = Boolean(openedAt) && !isClosed;
  const statusLabel = isClosed ? "Fechado" : hasOpenSession ? "Aberto" : "Não aberto";
  const statusClassName = isClosed
    ? "border-border/60 bg-muted text-muted-foreground"
    : hasOpenSession
    ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700"
    : "border-amber-500/20 bg-amber-500/10 text-amber-700";
  const balance = isClosed ? 0 : summary?.actual_total ?? 0;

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

            {isClosed && closedAt ? (
              <div className="mt-2 space-y-0.5">
                <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                  <Lock className="size-4" />
                  Fechado em {formatTime(closedAt)}
                </p>
                {closedBy && (
                  <p className="text-sm text-muted-foreground">
                    Fechado por: <span className="font-medium text-foreground">{closedBy}</span>
                  </p>
                )}
              </div>
            ) : openedAt ? (
              <div className="mt-2 space-y-0.5">
                <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock className="size-4" />
                  Aberto desde {formatTime(openedAt)}
                </p>
                {openedBy && (
                  <p className="text-sm text-muted-foreground">
                    Responsável: <span className="font-medium text-foreground">{openedBy}</span>
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Nenhuma abertura registrada para hoje.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 md:text-right">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {isClosed ? "Saldo final" : "Saldo atual"}
            </p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
              {formatCurrency(balance)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 md:justify-end">
            {!hasOpenSession && !isClosed && (
              <Button
                type="button"
                size="sm"
                className="min-h-[44px] rounded-full"
                onClick={onOpenCash}
              >
                <PlusCircle className="mr-1.5 size-4" />
                Abrir caixa
              </Button>
            )}
            {isClosed && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[44px] rounded-full"
                onClick={onOpenCash}
              >
                <RotateCcw className="mr-1.5 size-4" />
                Reabrir caixa
              </Button>
            )}
            {hasOpenSession && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-[44px] rounded-full"
                  onClick={onSangria}
                >
                  <MinusCircle className="mr-1.5 size-4" />
                  Sangria
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-[44px] rounded-full border-destructive/30 text-destructive hover:bg-destructive/10"
                  onClick={onCloseCash}
                >
                  <XCircle className="mr-1.5 size-4" />
                  Fechar caixa
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
